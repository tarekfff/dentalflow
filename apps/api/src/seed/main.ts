import { existsSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient, PrismaPg } from '@dentalflow/database';
import { DEMO_PASSWORD, DEMO_SLUG, DEMO_USERS, seedDemo } from './demo-seed';

/**
 * pnpm db:seed (from the repo root). Rebuilds the demo clinic; other
 * clinics are left alone.
 */
async function main(): Promise<void> {
  for (const file of [
    path.resolve('.env'),
    path.resolve(__dirname, '../../../../.env'),
  ]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error('Set DATABASE_URL (copy .env.example to .env)');

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  try {
    const summary = await seedDemo(prisma);
    const appUrl = process.env.APP_URL ?? 'http://localhost:3000';
    console.log(
      [
        `Demo clinic ready: ${summary.dentists} dentists, ${summary.services} services, ` +
          `${summary.patients} patients, ${summary.appointments} appointments this week, ${summary.pastAppointments} older ones, ${summary.followUps} follow-ups, ${summary.leads} requests, ${summary.products} products.`,
        '',
        `Log in at ${appUrl}/login with password "${DEMO_PASSWORD}":`,
        ...Object.values(DEMO_USERS).map((u) => `  ${u.email}  (${u.name})`),
        '',
        `Online booking page: ${appUrl}/book/${DEMO_SLUG}`,
      ].join('\n'),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
