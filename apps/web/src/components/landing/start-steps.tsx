import type { ReactNode } from "react";
import { CalendarCheck, Check, Link2 } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { t } from "@/i18n/fr";

const l = t.landing.start;

/** The three steps, one under the other, each with a picture of what it looks like. */
export function StartSteps() {
  const pictures = [<ClinicForm key="clinic" />, <Team key="team" />, <ShareLink key="link" />];
  return (
    <ol className="grid">
      {l.steps.map((step, i) => (
        <li key={step.title} data-reveal className="relative flex gap-5 pb-14 last:pb-0 sm:gap-8 md:pb-20">
          {i < l.steps.length - 1 && (
            <span
              aria-hidden
              className="in-line bg-primary/25 absolute start-6 top-16 bottom-2 w-0.5 origin-top -translate-x-1/2 rounded-full [--wait:500ms] sm:start-7 sm:top-18 rtl:translate-x-1/2"
            />
          )}
          <span
            aria-hidden
            className="in-pop bg-primary text-primary-foreground font-display flex size-12 shrink-0 items-center justify-center rounded-full text-xl font-bold sm:size-14 sm:text-2xl"
          >
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="pt-1.5 text-2xl font-semibold sm:pt-2 md:text-3xl">{step.title}</h3>
            <p className="text-muted-foreground mt-2 text-lg leading-relaxed">{step.text}</p>
            <div aria-hidden className="bg-accent relative mt-6 rounded-3xl p-4 select-none max-sm:-ms-17 sm:p-7">
              {pictures[i]}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Sheet({ children }: { children: ReactNode }) {
  return <div className="bg-card shadow-surface rounded-2xl p-5 sm:p-6">{children}</div>;
}

function ClinicForm() {
  return (
    <Sheet>
      <div className="grid gap-4">
        {l.form.fields.map((field) => (
          <div key={field.label} className="grid gap-1.5">
            <span className="text-sm font-medium">{field.label}</span>
            <span className="flex h-11 items-center justify-between gap-2 rounded-xl border px-3.5">
              <span className="truncate">{field.value}</span>
              <Check className="text-primary size-5 shrink-0" strokeWidth={2.5} />
            </span>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function Team() {
  return (
    <Sheet>
      <ul className="divide-y">
        {l.team.map((person) => (
          <li key={person.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
            <PersonAvatar name={person.name} color={person.color} className="size-11 text-sm" />
            <span className="grid min-w-32 flex-1">
              <span className="font-semibold">{person.name}</span>
              <span className="text-muted-foreground text-sm">{person.hours}</span>
            </span>
            <span className="bg-secondary rounded-full px-3 py-1.5 text-sm font-medium">{person.service}</span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function ShareLink() {
  return (
    <div className="grid gap-3">
      <div className="bg-card shadow-surface flex flex-wrap items-center gap-3 rounded-2xl p-3 ps-5">
        <Link2 className="text-primary size-5 shrink-0" />
        <span className="min-w-40 flex-1 truncate font-medium">{l.share.link}</span>
        <span className="bg-primary text-primary-foreground flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
          <Check className="size-4" strokeWidth={2.5} />
          {t.booking.copied}
        </span>
      </div>
      <div className="in-drop bg-ink text-ink-foreground flex items-center gap-4 rounded-2xl p-5 [--wait:900ms]">
        <span className="bg-highlight text-highlight-foreground flex size-11 shrink-0 items-center justify-center rounded-xl">
          <CalendarCheck className="size-5" />
        </span>
        <span className="grid min-w-0">
          <span className="text-lg font-semibold">{l.share.visit}</span>
          <span className="text-ink-muted">{l.share.when}</span>
        </span>
      </div>
    </div>
  );
}
