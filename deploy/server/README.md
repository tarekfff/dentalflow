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
