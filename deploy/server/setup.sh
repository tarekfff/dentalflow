#!/usr/bin/env bash
# One-time setup of a DentalFlow dev server (Ubuntu or Debian, run as root).
#
#   curl -fsSL https://raw.githubusercontent.com/tarekfff/dentalflow/<branch>/deploy/server/setup.sh | bash
#
# Safe to run again: every step checks what is already there.
# It does NOT change the root password or SSH login settings.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/tarekfff/dentalflow.git}"
BRANCH="${BRANCH:-claude/project-thread-j0t8w0}"
APP_DIR=/opt/dentalflow
CONF_DIR=/etc/dentalflow
NODE_MAJOR=24
PNPM_VERSION=10.28.0

log() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

[[ $EUID -eq 0 ]] || { echo "Run this as root." >&2; exit 1; }
command -v apt-get >/dev/null || { echo "This script supports Ubuntu/Debian only." >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive

log "Base packages"
apt-get update -q
apt-get install -y -q ca-certificates curl git gnupg ufw nginx openssl

log "Swap (Next.js dev + NestJS watch need memory)"
if ! swapon --show | grep -q . ; then
  mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
  if (( mem_mb < 8000 )); then
    fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
fi

log "Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

log "Node.js ${NODE_MAJOR} and pnpm ${PNPM_VERSION}"
if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') -lt $NODE_MAJOR ]]; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y -q nodejs
fi
node -e 'const [a,b]=process.versions.node.split(".").map(Number); if (a<24||(a===24&&b<9)) { console.error("Node "+process.version+" is older than 24.9"); process.exit(1) }'
npm install -g --silent "pnpm@${PNPM_VERSION}"

log "Claude Code CLI (for coding on this server; run 'claude' and sign in)"
npm install -g --silent @anthropic-ai/claude-code || echo "Claude Code CLI install failed; skipping."

log "Code in ${APP_DIR} (branch ${BRANCH})"
mkdir -p "$CONF_DIR"
[[ -f "$CONF_DIR/branch" ]] || echo "$BRANCH" > "$CONF_DIR/branch"
if [[ ! -d "$APP_DIR/.git" ]]; then
  git clone "$REPO_URL" "$APP_DIR"
  git -C "$APP_DIR" fetch --quiet origin "$(cat "$CONF_DIR/branch")"
  git -C "$APP_DIR" checkout --quiet -B "$(cat "$CONF_DIR/branch")" FETCH_HEAD
fi
cd "$APP_DIR"
[[ -f .env ]] || cp .env.example .env

# Docker publishes ports straight through iptables, past ufw. Keep the
# database and Redis on localhost so they are never reachable from outside.
cat > "$CONF_DIR/compose.override.yml" <<'YAML'
services:
  postgres:
    ports: !override
      - "127.0.0.1:5432:5432"
  redis:
    ports: !override
      - "127.0.0.1:6379:6379"
YAML

log "Update script and services"
install -m 755 "$APP_DIR/deploy/server/update.sh" /usr/local/bin/dentalflow-update

cat > /etc/systemd/system/dentalflow-dev.service <<UNIT
[Unit]
Description=DentalFlow dev servers (pnpm dev: web on :3000, API on :4000)
After=network-online.target docker.service
Wants=network-online.target
Requires=docker.service

[Service]
WorkingDirectory=${APP_DIR}
Environment=PATH=/usr/local/bin:/usr/bin:/bin
Environment=NEXT_TELEMETRY_DISABLED=1
Environment=TURBO_TELEMETRY_DISABLED=1
ExecStartPre=/usr/bin/docker compose -f docker-compose.yml -f ${CONF_DIR}/compose.override.yml up -d --wait
ExecStart=/usr/bin/env pnpm dev --ui=stream
Restart=always
RestartSec=5
KillMode=control-group

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/dentalflow-update.service <<UNIT
[Unit]
Description=Pull new commits on the followed DentalFlow branch and restart

[Service]
Type=oneshot
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=/usr/local/bin/dentalflow-update --auto
UNIT

cat > /etc/systemd/system/dentalflow-update.timer <<UNIT
[Unit]
Description=Check GitHub for new DentalFlow commits every 2 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min

[Install]
WantedBy=timers.target
UNIT

log "Web access on port 80 (password protected)"
if [[ ! -f "$CONF_DIR/htpasswd" ]]; then
  WEB_PASSWORD=$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-16)
  printf 'dentalflow:%s\n' "$(openssl passwd -apr1 "$WEB_PASSWORD")" > "$CONF_DIR/htpasswd"
  printf 'user: dentalflow\npassword: %s\n' "$WEB_PASSWORD" > "$CONF_DIR/web-login"
  chmod 600 "$CONF_DIR/web-login"
  chown root:www-data "$CONF_DIR/htpasswd" && chmod 640 "$CONF_DIR/htpasswd"
fi

cat > /etc/nginx/sites-available/dentalflow <<'NGINX'
map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      close;
}

server {
  listen 80 default_server;
  listen [::]:80 default_server;
  server_name _;

  auth_basic "DentalFlow dev";
  auth_basic_user_file /etc/dentalflow/htpasswd;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    # Next.js dev blocks cross-origin requests; present them as local.
    proxy_set_header Host localhost:3000;
    proxy_set_header Origin http://localhost:3000;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1d;
  }
}
NGINX
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/dentalflow /etc/nginx/sites-enabled/dentalflow
nginx -t
systemctl enable nginx && systemctl reload-or-restart nginx

log "Firewall (SSH stays open)"
ssh_port=$(sshd -T 2>/dev/null | awk '/^port / {print $2; exit}')
ufw allow 22/tcp
[[ -n "${ssh_port:-}" && "$ssh_port" != 22 ]] && ufw allow "${ssh_port}/tcp"
ufw allow 80/tcp
ufw --force enable

log "Install dependencies and start"
systemctl daemon-reload
/usr/local/bin/dentalflow-update --no-restart
systemctl enable --now dentalflow-dev.service dentalflow-update.timer
systemctl restart dentalflow-dev.service

ip=$(curl -4 -fsS --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
cat <<DONE

============================================================
 DentalFlow dev server is starting (first start takes ~1 min)

 Open:      http://${ip}
 Login:     $(sed -n 's/^user: //p' "$CONF_DIR/web-login")  /  $(sed -n 's/^password: //p' "$CONF_DIR/web-login")
            (saved in ${CONF_DIR}/web-login)

 Code:      ${APP_DIR}   (branch: $(cat "$CONF_DIR/branch"))
 Logs:      journalctl -u dentalflow-dev -f
 Switch:    dentalflow-update <branch>
 Auto:      new commits on the followed branch deploy within 2 minutes
============================================================
DONE
