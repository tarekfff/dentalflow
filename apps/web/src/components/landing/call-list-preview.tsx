import type { CSSProperties } from "react";
import { CalendarPlus, MoreHorizontal, Phone, Search } from "lucide-react";
import { DueDate, FollowUpReason, FollowUpStatusLabel, GroupTitle } from "@/components/follow-ups/parts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing.followUps;

/**
 * A still of the follow-up list while a patient is being booked from it.
 * Built from the list's own parts. Decorative.
 */
export function CallListPreview() {
  const groups = [
    { title: t.followUps.overdue, late: true, rows: l.late },
    { title: t.followUps.dueToday, late: false, rows: l.today },
  ];
  return (
    <div aria-hidden className="product-ui text-start text-sm select-none lg:flex lg:items-start">
      <div className="bg-card shadow-raised min-w-0 flex-1 overflow-hidden rounded-2xl border">
        <div className="flex items-center justify-between gap-4 border-b p-3 sm:px-4">
          <div className="bg-secondary flex rounded-xl p-1">
            {(["due", "open", "done"] as const).map((tab) => (
              <span
                key={tab}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-medium whitespace-nowrap",
                  tab === "due" ? "bg-card shadow-surface" : "text-muted-foreground",
                  tab === "open" && "max-sm:hidden",
                )}
              >
                {t.followUps.tabs[tab]}
              </span>
            ))}
          </div>
          <Search className="text-muted-foreground size-4 lg:me-12" />
        </div>
        {groups.map((group, g) => (
          <div key={group.title}>
            <div className="bg-muted border-b px-4 py-2 sm:px-5">
              <GroupTitle count={group.rows.length} late={group.late}>
                {group.title}
              </GroupTitle>
            </div>
            {group.rows.map((row, i) => (
              <div
                key={row.name}
                style={{ "--i": g + i } as CSSProperties}
                className={cn(
                  "in-pop flex items-start gap-3 border-b px-4 py-3.5 last:border-b-0 sm:gap-5 sm:px-5 lg:pe-16",
                  row.name === l.dialog.name && "bg-accent",
                )}
              >
                <DueDate from={row.due} late={group.late} />
                <div className="grid min-w-0 flex-1 gap-x-5 gap-y-2.5 sm:grid-cols-[9rem_minmax(0,1fr)]">
                  <span className="grid content-start gap-0.5">
                    <span className="font-semibold">{row.name}</span>
                    <span className="text-muted-foreground text-xs tabular-nums">{row.phone}</span>
                  </span>
                  <FollowUpReason
                    reason={row.reason}
                    service={{ name: row.service }}
                    details={"calls" in row ? t.followUps.attempts(row.calls) : row.service}
                    note={"note" in row ? row.note : null}
                  />
                </div>
                <span className="w-24 max-sm:hidden">
                  <FollowUpStatusLabel status={row.status} />
                </span>
                <MoreHorizontal className="text-muted-foreground size-4 shrink-0" />
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="in-drop bg-card shadow-raised relative mx-4 -mt-6 grid gap-4 rounded-2xl border p-5 [--wait:1200ms] sm:ms-auto sm:max-w-sm lg:mx-0 lg:-ms-12 lg:mt-24 lg:w-88 lg:shrink-0">
        <div className="grid gap-0.5">
          <span className="font-display text-lg font-semibold">{t.calendar.bookTitle}</span>
          <span className="text-muted-foreground">{t.calendar.fromFollowUp(l.dialog.reason)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
          <span className="font-medium">{l.dialog.name}</span>
          <span className="text-muted-foreground flex items-center gap-1.5 tabular-nums">
            <Phone className="size-3.5" />
            {l.dialog.phone}
          </span>
        </div>
        <div className="grid gap-2">
          <span className="font-medium">{l.dialog.day}</span>
          <div className="grid grid-cols-4 gap-2">
            {l.dialog.slots.map((slot) => (
              <span
                key={slot}
                className={cn(
                  "rounded-lg border py-1.5 text-center font-medium tabular-nums",
                  slot === l.dialog.slot && "bg-primary text-primary-foreground border-primary",
                )}
              >
                {slot}
              </span>
            ))}
          </div>
        </div>
        <span className="bg-primary text-primary-foreground flex h-10 items-center justify-center gap-2 rounded-lg font-medium">
          <CalendarPlus className="size-4" />
          {t.calendar.confirmBooking}
        </span>
      </div>
    </div>
  );
}
