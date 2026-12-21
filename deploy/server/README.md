# Dev server

Scripts that turn a fresh Ubuntu/Debian machine into a DentalFlow dev server:
PostgreSQL and Redis in Docker, `pnpm dev` (web on :3000, API on :4000) kept up
by systemd, and nginx on port 80 with a password in front of the web app.

## First setup (as root on the server)

```bash
curl -fsSL https://raw.githubusercontent.com/tarekfff/dentalflow/claude/project-thread-j0t8w0/deploy/server/setup.sh | bash
```

At the end it prints the URL and the web login (also saved in `/etc/dentalflow/web-login`).

What it does not touch: the root password and SSH settings. The firewall (ufw)
allows SSH (port 22 and the port sshd uses) and HTTP (80) only. PostgreSQL and
Redis listen on localhost only.

## Day to day

| Command | What it does |
| --- | --- |
| `journalctl -u dentalflow-dev -f` | Live logs of web + API |
| `systemctl restart dentalflow-dev` | Restart web + API |
| `dentalflow-update` | Pull the followed branch, install, migrate, restart |
| `dentalflow-update <branch>` | Follow another branch from now on |
| `cat /etc/dentalflow/branch` | Which branch the server follows |

A timer checks GitHub every 2 minutes and deploys new commits on the followed
branch. It never overwrites uncommitted edits in `/opt/dentalflow`; if you code
directly on the server, commit and push from there.

## Shared server (current dev server)

The live dev server also hosts other projects, so `setup.sh` was **not** run
there (it takes port 80 and resets the firewall). It was set up by hand with
the same layout, adapted to fit next to the existing services:

| What | Where |
| --- | --- |
| URL | https://dentalflow.65.109.154.154.sslip.io (basic auth, login in `/etc/dentalflow/web-login`) |
| Reverse proxy | the server's existing Caddy, one site file: `/opt/sites/dentalflow.caddy` |
| Web (Next.js dev) | :3000, reachable only from Caddy's Docker network (one ufw rule) |
| API (NestJS) | :4000, localhost only |
| PostgreSQL | 127.0.0.1:5433 (5432 is taken by the host's own PostgreSQL) |
| Redis | 127.0.0.1:6380 (6379 is taken by the host's own Redis) |
| Node 24 + pnpm | `/opt/dentalflow-node`, used only by DentalFlow (no system-wide Node) |
| Service | `dentalflow-dev` (memory capped at 8 GB, lower CPU priority) |

The ports live in `/opt/dentalflow/.env`. The installed `dentalflow-update` is
a local copy adjusted for this Node path and these ports, so it does not
overwrite itself from the repo; the repo version is kept in
`/etc/dentalflow/update.sh.upstream` for comparison.

Caddy reaches the web app through Docker's `edge` network gateway
(172.21.0.1). If that network is recreated, update the site file and the ufw
rule with the new address.

To set up another shared server, paste
[`claude-code-prompt.md`](./claude-code-prompt.md) into Claude Code on it.
