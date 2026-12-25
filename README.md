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

### WhatsApp

Each clinic links its own number in Settings > WhatsApp, by QR code or by phone number and code. Messages go through [OpenWA](https://github.com/rmyndharis/OpenWA) (MIT), which docker compose runs on demand:

```bash
openssl rand -hex 32                    # put it in .env as OPENWA_API_KEY
                                        # and set OPENWA_URL="http://localhost:2785"
docker compose --profile whatsapp up -d
```

Set the key before the first start: OpenWA creates its admin key from it once. Without these two values WhatsApp is off and everything else works. Plan about 300 to 500 MB of memory per linked clinic, and raise `OPENWA_MEM_LIMIT` (default `2g`) to match. `OPENWA_ENGINE=baileys` needs far less, but numbers get banned more easily.

- A confirmation, two reminders, a move and a cancellation go out by e-mail, WhatsApp or both, by what the patient gave.
- While a clinic's WhatsApp is out, its messages wait in the `whatsapp` queue and leave when it is back. Those that no longer make sense by then are dropped. E-mails are not affected.
- When a link needs its owner (the phone ended it), the dashboard says so and the owner gets one e-mail.
- OpenWA is unofficial: WhatsApp can ban a number that uses it. Use a dedicated number per clinic. `WhatsappProvider` in `apps/api/src/modules/whatsapp` is the place for an adapter to Meta's official API.

### Plans and administration

Every clinic has a plan. The plans, their prices, features and limits, and the free trial are in the database: the migration adds the defaults, and `/admin` changes them for the home page and every clinic at once.

Nobody has access to `/admin` at first. Sign up, then on the server:

```bash
pnpm admin:grant you@example.com            # --remove takes it back
```

- When its trial or paid time ends, a clinic can read everything and change nothing. `mayChangeData` in `apps/api/src/common/plan/clinic-plan.ts` is the one place for that rule.
- During the trial the owner changes plan freely. After it they ask for one: admins get an e-mail, and set the plan and its end in `/admin` once paid. There is no online payment.
- Clinics that existed before the plans keep everything, without an end.

### CRM

`/crm` follows people who asked for a visit or a price, and brings back patients who stopped coming.

- A request (`Lead`) follows its appointment: booked with it, won when the visit is completed, open again when it is cancelled or missed. `lead-visits.ts` is the one place for that rule.
- The list of patients to bring back is computed, not stored: absent, cancelled, or not seen for 6, 9 or 12 months, without a coming visit or an open follow-up. A call or a message takes a patient off it for 14 days, and a patient can refuse to be contacted.
- Messages open in the clinic's own WhatsApp, ready to send. The app never sends them in bulk, because WhatsApp bans numbers that do.

### Stock

`/stock` holds the products, their lots, the orders by supplier and what each treatment uses.

- A quantity only changes through `stock-ledger.ts`, which writes a movement for every change and uses the lot that expires first.
- Completing a visit takes out what its treatment uses. A visit is never blocked because a product ran out.
- Prices and costs are the owner's: the API leaves them out for everyone else.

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
| `pnpm admin:grant <email>` | Opens `/admin` for an existing account |
| `pnpm db:seed` | Rebuilds the demo clinic: 3 dentists, 6 services, patients, appointments, follow-ups, CRM requests and a stock |

Emails sent in development (invitations, booking confirmations and reminders) land in Mailpit at http://localhost:8025.

The first time you run Playwright, install its browser with `pnpm --filter web exec playwright install chromium`.
