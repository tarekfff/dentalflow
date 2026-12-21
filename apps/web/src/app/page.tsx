import { Suspense } from "react";
import { getApiHealth } from "@/lib/api";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">DentalFlow</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Appointments, patients and follow-up visits for dental clinics.
        </p>
      </header>

      <section
        aria-labelledby="system-status"
        className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
      >
        <h2 id="system-status" className="mb-4 text-lg font-medium">
          System status
        </h2>
        <Suspense fallback={<p className="text-zinc-500">Checking the API…</p>}>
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
        <StatusBadge ok={false} label="API unreachable" />
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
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
        label={health.status === "ok" ? "API healthy" : "API degraded"}
      />
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <dt className="text-zinc-500">Database</dt>
        <dd data-testid="check-database">{health.checks.database}</dd>
        <dt className="text-zinc-500">Redis</dt>
        <dd data-testid="check-redis">{health.checks.redis}</dd>
        <dt className="text-zinc-500">Checked at</dt>
        <dd>
          <time dateTime={health.timestamp}>
            {new Date(health.timestamp).toLocaleString("fr-DZ", {
              timeZone: "Africa/Algiers",
            })}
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
