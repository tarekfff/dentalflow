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
- Reminders only through BullMQ with unique job ids; the worker re-checks the appointment before sending.
- No medical records in v1.
- Times stored in UTC, shown in the clinic timezone (Africa/Algiers).
- Every feature ships with tests. API: Jest + supertest. Web: Playwright for key flows.

## Commands
- docker compose up -d
- pnpm dev | pnpm test | pnpm lint
- pnpm --filter database prisma migrate dev
