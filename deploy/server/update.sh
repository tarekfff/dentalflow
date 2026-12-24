#!/usr/bin/env bash
# Deploy the latest commit of the followed branch to this dev server.
#
#   dentalflow-update              pull the followed branch, install, migrate, restart
#   dentalflow-update <branch>     follow another branch from now on, then deploy it
#   dentalflow-update --auto       used by the timer: does nothing unless GitHub has new commits
#   dentalflow-update --no-restart install and migrate only (used by setup.sh)
#
# Local edits are never overwritten: if the working tree has uncommitted
# changes, or the branch has diverged, it stops and says so.
set -euo pipefail

APP_DIR=/opt/dentalflow
CONF_DIR=/etc/dentalflow
COMPOSE=(docker compose -f docker-compose.yml -f "$CONF_DIR/compose.override.yml")

mode=manual
restart=1
case "${1:-}" in
  --auto) mode=auto; shift ;;
  --no-restart) restart=0; shift ;;
esac
[[ -n "${1:-}" ]] && echo "$1" > "$CONF_DIR/branch"
branch=$(cat "$CONF_DIR/branch")

cd "$APP_DIR"
git fetch --quiet origin "$branch"
remote=$(git rev-parse FETCH_HEAD)
current=$(git rev-parse --abbrev-ref HEAD)

if [[ $mode == auto && $current == "$branch" ]] && git merge-base --is-ancestor "$remote" HEAD; then
  exit 0 # already up to date
fi

if [[ -n $(git status --porcelain --untracked-files=no) ]]; then
  echo "Uncommitted changes in $APP_DIR; not updating. Commit or stash them first." >&2
  [[ $mode == auto ]] && exit 0 || exit 1
fi

if git show-ref --verify --quiet "refs/heads/$branch"; then
  git checkout --quiet "$branch"
else
  git checkout --quiet -b "$branch" FETCH_HEAD
fi
if ! git merge --ff-only --quiet FETCH_HEAD; then
  echo "Local branch $branch has diverged from GitHub; not updating." >&2
  [[ $mode == auto ]] && exit 0 || exit 1
fi
echo "Deploying $branch at $(git rev-parse --short HEAD): $(git log -1 --format=%s)"

# Pick up a newer update script from the repo next time.
[[ -f deploy/server/update.sh ]] && install -m 755 deploy/server/update.sh /usr/local/bin/dentalflow-update

pnpm install --frozen-lockfile
"${COMPOSE[@]}" up -d --wait
if [[ -d packages/database/prisma/migrations ]]; then
  pnpm --filter database db:deploy
fi

if (( restart )); then
  systemctl restart dentalflow-dev.service
  echo "Restarted. Logs: journalctl -u dentalflow-dev -f"
fi
