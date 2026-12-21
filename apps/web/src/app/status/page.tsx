import { Suspense } from "react";
import type { Metadata } from "next";
import { getApiHealth } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/i18n/fr";

export const metadata: Metadata = { title: t.status.title };

export default function StatusPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">DentalFlow</h1>
        <p className="text-muted-foreground">{t.app.tagline}</p>
      </header>

      <section
        aria-labelledby="system-status"
        className="bg-card rounded-xl border p-6 shadow-sm"
      >
        <h2 id="system-status" className="mb-4 text-lg font-medium">
          {t.status.title}
        </h2>
        <Suspense fallback={<p className="text-muted-foreground">{t.status.checking}</p>}>
          <ApiHealth />
        </Suspense>
      </section>
    </main>
  );
}

async function ApiHealth() {
  const result = await getApiHealth();

  if (!result.reachable) {
    return (
      <div data-testid="api-status" data-status="unreachable">
        <StatusBadge ok={false} label={t.status.unreachable} />
        <p className="text-muted-foreground mt-3 text-sm">
          Start it with <code>pnpm dev</code> after{" "}
          <code>docker compose up -d</code>. ({result.error})
        </p>
      </div>
    );
  }

  const { health } = result;
  return (
    <div data-testid="api-status" data-status={health.status}>
      <StatusBadge
        ok={health.status === "ok"}
        label={health.status === "ok" ? t.status.healthy : t.status.degraded}
      />
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t.status.database}</dt>
        <dd data-testid="check-database">{health.checks.database}</dd>
        <dt className="text-muted-foreground">{t.status.redis}</dt>
        <dd data-testid="check-redis">{health.checks.redis}</dd>
        <dt className="text-muted-foreground">{t.status.checkedAt}</dt>
        <dd>
          <time dateTime={health.timestamp}>
            {formatDateTime(health.timestamp, "Africa/Algiers")}
          </time>
        </dd>
      </dl>
    </div>
  );
}

function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
        ok
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
      }`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full ${ok ? "bg-emerald-500" : "bg-red-500"}`}
      />
      {label}
    </span>
  );
}
