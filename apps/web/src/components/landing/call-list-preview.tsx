import type { CSSProperties } from "react";
import { BellRing, CalendarCheck, Phone } from "lucide-react";
import { PersonAvatar } from "@/components/person-avatar";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing.followUps;

/** Today's calls as notifications: what is left to do is loud, what is done is quiet. Decorative. */
export function CallListPreview() {
  return (
    <div aria-hidden className="bg-ink text-ink-foreground shadow-raised rounded-[2rem] p-5 select-none sm:p-8">
      <div className="flex items-center gap-4">
        <span className="bg-ink-raised relative flex size-14 shrink-0 items-center justify-center rounded-2xl">
          <BellRing className="in-ring size-7 origin-top [--wait:1300ms]" />
          <span className="in-pop bg-highlight text-highlight-foreground ring-ink font-display absolute -end-2 -top-2 flex size-7 items-center justify-center rounded-full text-sm font-bold ring-4 [--wait:1200ms]">
            {l.sample.filter((row) => row.status === "PENDING").length}
          </span>
        </span>
        <span className="grid">
          <span className="font-display text-xl font-semibold sm:text-2xl">{l.sampleTitle}</span>
          <span className="text-ink-muted">{l.sampleHint}</span>
        </span>
      </div>
      <ul className="mt-7 grid gap-3">
        {l.sample.map((row, i) => {
          const pending = row.status === "PENDING";
          const Icon = pending ? Phone : CalendarCheck;
          return (
            <li
              key={row.name}
              style={{ "--i": i } as CSSProperties}
              className={cn(
                "in-drop flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl p-4 sm:p-5",
                pending ? "bg-card text-foreground" : "bg-ink-raised",
              )}
            >
              <PersonAvatar
                name={row.name}
                className={cn("size-12 text-sm", !pending && "bg-ink text-ink-foreground")}
              />
              <span className="grid min-w-36 flex-1">
                <span className="text-lg leading-tight font-semibold">{row.name}</span>
                <span className={pending ? "text-muted-foreground" : "text-ink-muted"}>{row.reason}</span>
                {row.due && (
                  <span className={cn("mt-1 text-sm font-semibold", row.due === "overdue" && "text-destructive")}>
                    {t.followUps[row.due]}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full text-sm font-semibold",
                  pending && "bg-highlight text-highlight-foreground px-4 py-2.5",
                )}
              >
                <Icon className="size-4" strokeWidth={2.5} />
                {t.followUps.statuses[row.status]}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
