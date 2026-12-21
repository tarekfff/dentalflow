# DentalFlow

Dental clinic appointment SaaS: appointments, patients, follow-up visits and reminders. Built for clinics in Algeria first (French and Arabic).

See [`CLAUDE.md`](./CLAUDE.md) for the layout and the rules every change must follow.

## Requirements

- Node.js 24.9+ (see `.nvmrc`; NestJS 12 is ESM-only and Jest needs Node's native `require(esm)`)
- pnpm 10 (`corepack enable`)
- Docker (for PostgreSQL 16 and Redis 7)

## Getting started

```bash
cp .env.example .env
docker compose up -d        # PostgreSQL :5432, Redis :6379, Mailpit :8025
pnpm install
pnpm --filter database prisma migrate dev
pnpm db:seed                # optional: demo clinic with a week of data
pnpm dev                    # API on http://localhost:4000, web on http://localhost:3000
```

Open http://localhost:3000 and sign up a clinic, or log in to the demo clinic (password `demo1234`):

| Account | Role |
| --- | --- |
| `owner@demo.dentalflow.dz` | Owner and dentist |
| `benali@demo.dentalflow.dz`, `saadi@demo.dentalflow.dz` | Dentists |
| `accueil@demo.dentalflow.dz` | Receptionist |

The demo's public booking page is http://localhost:3000/book/demo. `pnpm db:seed` rebuilds only the demo clinic, around today's date; other clinics are untouched. `/status` shows whether the API, PostgreSQL and Redis are up.

## Workspace

| Path | What it is |
| --- | --- |
| `apps/web` | Next.js (App Router, Tailwind, shadcn/ui) dashboard, public booking page `/book/[slug]` and manage link `/rdv/[token]` |
| `apps/api` | NestJS REST API. `src/modules/*` for features, `src/infrastructure/*` for database, Redis and mail. Runs the BullMQ reminder worker (`NOTIFICATIONS_WORKER=false` to turn it off) |
| `packages/database` | Prisma schema, migrations and the generated client |
| `packages/validation` | Zod schemas shared by web and api |
| `packages/config` | Shared TypeScript config |

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs every app and package in watch mode |
| `pnpm build` | Builds everything (Turborepo, dependencies first) |
| `pnpm lint` / `pnpm typecheck` | Lint (ESLint for web, oxlint for api) and type checks |
| `pnpm test` | Unit tests (no Docker needed) |
| `pnpm test:e2e` | API e2e tests (Jest + supertest, on a separate `dentalflow_test` database) and web key flows (Playwright). Needs `docker compose up -d`, and `pnpm build` first for Playwright |
| `pnpm --filter database prisma migrate dev` | Creates and applies a migration |
| `pnpm db:seed` | Rebuilds the demo clinic: 3 dentists, 6 services, 50 patients, a week of appointments and follow-ups |

Emails sent in development (invitations, booking confirmations and reminders) land in Mailpit at http://localhost:8025.

The first time you run Playwright, install its browser with `pnpm --filter web exec playwright install chromium`.
