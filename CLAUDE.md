# DentalFlow

Dental clinic appointment SaaS (Algeria first). Plan pages in Notion are the spec.

## Layout
- apps/web: Next.js App Router, TypeScript, Tailwind, shadcn/ui, FullCalendar, TanStack Table, React Hook Form + Zod
- apps/api: NestJS, Prisma, PostgreSQL, Redis + BullMQ
- packages/database: Prisma schema and migrations
- packages/validation: Zod schemas shared by web and api

## Rules
- Every clinic-owned table has organizationId. Take it from the logged-in user, never from the request. The one exception is DentalFlow's own administration (`/admin`), behind PlatformAdminGuard.
- Double booking is blocked by a PostgreSQL exclusion constraint (btree_gist), not only by app code.
- What a clinic may use comes from its plan, checked in the API: `@RequiresFeature` on routes, `PlansService.assertRoom` for limits, 402 when refused. Plans, prices and the trial are rows edited in `/admin`, never constants.
- FollowUpTask and Appointment are separate tables.
- CRM requests (Lead) move with their appointment through `lead-visits.ts`. No bulk WhatsApp messages.
- A stock quantity changes only through `stock-ledger.ts`. Prices and costs go to the owner only.
- Reminders only through BullMQ with unique job ids; the worker re-checks the appointment before sending.
- No medical records in v1.
- Times stored in UTC, shown in the clinic timezone (Africa/Algiers).
- Every feature ships with tests. API: Jest + supertest. Web: Playwright for key flows.

## Dev server and the `dev` branch
- The dev server follows the `dev` branch and deploys every new commit on it within 2 minutes.
- Start each thread's branch from `origin/dev`.
- When your work is committed and its tests pass, merge it into `dev` and push:
  `git fetch origin dev && git checkout -B dev origin/dev && git merge --no-edit <your-branch> && git push origin dev`, then `git checkout <your-branch>`.
  If the merge conflicts, resolve it on `dev` the same way. Still open your PR from your own branch as usual.
- Never force-push, rebase or reset `dev`: the server only fast-forwards, so rewritten history stops deploys.

## Commands
- docker compose up -d
- pnpm dev | pnpm test | pnpm lint
- pnpm --filter database prisma migrate dev
