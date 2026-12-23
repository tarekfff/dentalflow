import { existsSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient, PrismaPg } from '@dentalflow/database';

/**
 * pnpm admin:grant <email> (from the repo root). Opens /admin for an account that
 * exists already; `--remove` closes it again. Only possible on the server: e-mail
 * addresses are not verified at sign up, so an address in the settings would not
 * prove who holds the account.
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const remove = args.includes('--remove');
  const email = args.find((a) => !a.startsWith('--'))?.toLowerCase();
  if (!email) throw new Error('Usage: pnpm admin:grant <email> [--remove]');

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
    const { count } = await prisma.user.updateMany({
      where: { email },
      data: { platformAdmin: !remove },
    });
    if (count === 0)
      throw new Error(`No account uses ${email}. Sign up first, then retry.`);
    console.log(
      remove
        ? `${email} no longer has access to /admin.`
        : `${email} can now open /admin.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
