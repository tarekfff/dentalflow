import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { Client } from 'pg';

/**
 * Points the e2e tests at a separate database (`<name>_test`, or
 * TEST_DATABASE_URL), creates it if needed and applies all migrations.
 * Needs `docker compose up -d`.
 */
export default async function globalSetup(): Promise<void> {
  const root = path.resolve(__dirname, '../../../..');
  loadEnv({ path: path.join(root, '.env'), quiet: true });

  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl && !process.env.TEST_DATABASE_URL) {
    throw new Error('Set DATABASE_URL (copy .env.example to .env)');
  }
  const testUrl = new URL(process.env.TEST_DATABASE_URL ?? baseUrl!);
  if (!process.env.TEST_DATABASE_URL) {
    testUrl.pathname = `${testUrl.pathname.replace(/_test$/, '')}_test`;
  }
  const dbName = testUrl.pathname.slice(1);

  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const exists = await admin.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  }
  await admin.end();

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: path.join(root, 'packages/database'),
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'ignore',
  });

  // Inherited by the test workers; ConfigModule never overrides set variables.
  process.env.DATABASE_URL = testUrl.toString();
  process.env.BCRYPT_ROUNDS = '4';
  process.env.JWT_SECRET = 'e2e-test-secret-that-is-long-enough-32';
  // Tests drive the notification processor themselves, on their own queue.
  process.env.NOTIFICATIONS_WORKER = 'false';
  process.env.BULLMQ_PREFIX = 'dentalflow-test';
  // Never a real gateway; whatsapp.e2e-spec.ts starts a fake one.
  process.env.OPENWA_URL = '';
  process.env.OPENWA_API_KEY = '';
}
