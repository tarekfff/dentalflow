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
docker compose up -d        # PostgreSQL on :5432, Redis on :6379
pnpm install
pnpm dev                    # API on http://localhost:4000, web on http://localhost:3000
```

Open http://localhost:3000: the home page calls the API's `GET /health` and shows whether PostgreSQL and Redis are up.

## Workspace

| Path | What it is |
| --- | --- |
| `apps/web` | Next.js (App Router, Tailwind) dashboard and, later, the public booking page |
| `apps/api` | NestJS REST API. `src/modules/*` for features, `src/infrastructure/*` for database and Redis |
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
| `pnpm test:e2e` | API e2e tests (Jest + supertest) and web key flows (Playwright). Needs `docker compose up -d`, and `pnpm build` first for Playwright |
| `pnpm --filter database prisma migrate dev` | Creates and applies a migration |

The first time you run Playwright, install its browser with `pnpm --filter web exec playwright install chromium`.
