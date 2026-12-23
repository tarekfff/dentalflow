import type { ReactNode } from "react";
import Link from "next/link";
import { Armchair, CalendarClock, PhoneCall, type LucideIcon } from "lucide-react";
import type { AppointmentDto, AppointmentStatus } from "@dentalflow/validation";
import { Card } from "@/components/ui/card";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

type State = "done" | "here" | "ahead" | "missed";

const STATE: Partial<Record<AppointmentStatus, State>> = {
  COMPLETED: "done",
  ARRIVED: "here",
  IN_TREATMENT: "here",
  NO_SHOW: "missed",
};

const LOOK: Record<State, string> = {
  done: "bg-primary",
  here: "bg-highlight",
  ahead: "bg-primary/20",
  missed: "bg-[repeating-linear-gradient(135deg,var(--input)_0_3px,transparent_3px_6px)] ring-1 ring-inset ring-input",
};

/** The day at a glance: one block per visit, in the order of the day. */
export function TodayCard({
  visits,
  next,
  calls,
  timeZone,
}: {
  /** Without the cancelled ones. */
  visits: AppointmentDto[];
  next: AppointmentDto | undefined;
  /** Null when the plan has no call list. */
  calls: number | null;
  timeZone: string;
}) {
  const states = [...visits]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((a): { id: string; state: State } => ({ id: a.id, state: STATE[a.status] ?? "ahead" }));
  const count = (state: State) => states.filter((s) => s.state === state).length;
  const done = count("done");
  const legend = (
    [
      ["done", t.overview.states.done(done)],
      ["here", t.overview.states.here],
      ["ahead", t.overview.states.ahead],
      ["missed", t.overview.states.missed(count("missed"))],
    ] as const
  ).filter(([state]) => count(state) > 0);

  return (
    <Card className="gap-0 overflow-hidden py-0" data-testid="today">
      <div className="grid gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="grid gap-2">
            <h2 className="text-muted-foreground font-sans text-sm font-medium">{t.overview.today}</h2>
            <p className="flex items-baseline gap-2.5">
              <span className="font-display text-5xl leading-none font-bold tracking-tight tabular-nums">
                {done}
                <span className="text-muted-foreground text-2xl font-semibold tracking-normal"> / {visits.length}</span>
              </span>
              <span className="text-sm font-medium">{t.overview.doneOf(visits.length)}</span>
            </p>
          </div>
          {legend.length > 0 ? (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {legend.map(([state, label]) => (
                <li key={state} className="flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-2.5 rounded-[3px]", LOOK[state])} />
                  <span className="font-semibold tabular-nums">{count(state)}</span>
                  <span className="text-muted-foreground">{label}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div aria-hidden className="flex h-7 gap-0.5 sm:gap-1">
          {states.length === 0 ? <span className="bg-muted flex-1 rounded-md" /> : null}
          {states.map(({ id, state }, i) => (
            <span
              key={id}
              className={cn("rise min-w-0 flex-1 rounded-[3px] sm:rounded-md", LOOK[state])}
              style={{ animationDelay: `${i * 18}ms` }}
            />
          ))}
        </div>
      </div>
      <dl className="grid grid-cols-2 border-t sm:grid-cols-[1.6fr_1.2fr_1fr]">
        <Fact icon={CalendarClock} label={t.overview.nextPatient} className="max-sm:col-span-2 max-sm:border-b">
          {next ? (
            <Link href={`/patients/${next.patient.id}`} className="flex min-w-0 gap-1.5 hover:underline">
              <span className="tabular-nums">{formatTime(next.startsAt, timeZone)}</span>
              <span className="truncate font-medium">
                {next.patient.firstName} {next.patient.lastName}
              </span>
            </Link>
          ) : (
            t.overview.noNext
          )}
        </Fact>
        <Fact icon={Armchair} label={t.overview.waiting} className="sm:border-s">
          {visits.filter((a) => a.status === "ARRIVED").length}
        </Fact>
        {calls === null ? null : (
          <Fact icon={PhoneCall} label={t.overview.followUpsDue} className="border-s">
            <Link href="/follow-ups" className="hover:underline">
              {calls}
            </Link>
          </Fact>
        )}
      </dl>
    </Card>
  );
}

function Fact({
  icon: Icon,
  label,
  className,
  children,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3 px-4 py-3.5 sm:px-5", className)}>
      <span className="bg-accent text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
        <Icon aria-hidden className="size-4.5" />
      </span>
      <div className="grid min-w-0 gap-0.5">
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="min-w-0 text-sm leading-tight font-semibold">{children}</dd>
      </div>
    </div>
  );
}
