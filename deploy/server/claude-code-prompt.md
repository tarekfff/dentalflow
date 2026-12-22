Set up the DentalFlow dev server on this machine, alongside the projects already running here. Do not break, stop, restart, or reconfigure anything that already exists.

1. Look first, change nothing yet. Check the OS, CPU, RAM, disk and swap. Check what is listening and on which ports (`ss -tlnp`), the Docker containers and their published ports, the systemd services, pm2 if it is there, which reverse proxy is in use (nginx, Caddy, Traefik, Apache) and its sites, the firewall rules (ufw or iptables), and the versions of Node, pnpm and Docker. Give me a short summary of what's there, then continue.

2. Code: clone https://github.com/tarekfff/dentalflow into /opt/dentalflow and check out branch `claude/project-thread-j0t8w0`. Read CLAUDE.md, README.md and deploy/server/ (setup.sh, update.sh). Use them as a reference only. Do NOT run setup.sh as-is, because it takes over port 80 and resets the firewall.

3. Node 24.9+ and pnpm 10.28: if the system Node is older and other projects depend on it, don't upgrade it. Install Node 24 for DentalFlow only (for example with fnm or nvm, or a separate binary under /opt) and use that path in the service. Install Docker only if it's missing. Don't change the Docker daemon settings.

4. Postgres and Redis: run them from the repo's docker-compose.yml with a compose override that binds them to 127.0.0.1 only. If 5432, 6379, 3000 or 4000 are already taken, pick free ports. Put the ports in /opt/dentalflow/.env (DATABASE_URL, REDIS_URL, API_PORT, API_URL), and add a web port if needed (`pnpm --filter web dev --port N`, or a systemd override). Use a compose project name that won't clash with the others (it is `dentalflow`).

5. Run `pnpm install` and then `pnpm dev --ui=stream` as a systemd service called `dentalflow-dev` (Restart=always, starts at boot). Check that the web home page shows the API, PostgreSQL and Redis as up.

6. Access from the browser:
   - If a reverse proxy already serves port 80/443, add a NEW site or vhost for DentalFlow only. Use a subdomain if I have one pointing here, otherwise a free port such as 8080. Don't edit the existing sites. Proxy to the web port with websocket upgrade headers, and set the upstream `Host` and `Origin` headers to `localhost:<web port>` (Next.js dev blocks cross-origin requests otherwise). Protect it with basic auth and give me the user and password. Test the config (for example `nginx -t`) before reloading, and reload, don't restart.
   - If there is no reverse proxy, install nginx only if port 80 is free. Otherwise use a free port.
   - Firewall: only ADD a rule for the new port. Never remove rules, never reset or disable the firewall, and always keep SSH open.

7. Auto-deploy: install deploy/server/update.sh as /usr/local/bin/dentalflow-update, adjusted to this server's ports, compose override path and Node path. Add a systemd timer that runs `dentalflow-update --auto` every 2 minutes. It must never overwrite uncommitted local changes.

8. Don't change the root password, the SSH config, or anything belonging to the other projects.

When you're done, tell me: the URL and login, the ports you used, the commands for logs, restart, and switching branches (`dentalflow-update <branch>`), and anything you couldn't do. Before you change anything that another project uses, stop and ask me.
