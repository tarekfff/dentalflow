import type { ReactNode } from "react";
import type { FollowUpStatus } from "@dentalflow/validation";
import { SERVICE_ICON_COMPONENTS } from "@/components/services/service-icons";
import { serviceLook, type ServiceRef } from "@/components/services/service-look";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

/* What the follow-up list is made of; the home page's picture uses the same parts. */

const STATUS_DOT: Record<FollowUpStatus, string> = {
  PENDING: "bg-amber-500",
  CONTACTED: "bg-sky-500",
  BOOKED: "bg-violet-500",
  COMPLETED: "bg-emerald-500",
  UNREACHABLE: "bg-red-500",
  POSTPONED: "bg-zinc-400",
  CANCELLED: "bg-zinc-400",
};

export function FollowUpStatusLabel({ status }: { status: FollowUpStatus }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])} />
      <span className={cn(status === "CANCELLED" && "text-muted-foreground line-through")}>
        {t.followUps.statuses[status]}
      </span>
    </span>
  );
}

/** The day to call, like a day of the calendar: its number over its month, then the last day or how late it is. */
export function DueDate({
  from,
  to,
  late,
  daysLate,
}: {
  from: string;
  to?: string | null;
  late?: boolean;
  daysLate?: number;
}) {
  return (
    <span className="flex items-center gap-3 whitespace-nowrap">
      <span className="grid w-9 justify-items-center leading-tight">
        <span className={cn("text-base font-semibold tabular-nums", late && "text-destructive")}>
          {Number(from.slice(8))}
        </span>
        <span className="text-muted-foreground text-xs">
          {formatDay(from, { day: undefined, year: undefined, month: "short" })}
        </span>
      </span>
      {to || daysLate ? (
        <span className="grid gap-0.5 text-xs">
          {to ? (
            <span className="text-muted-foreground">{t.followUps.until(formatDay(to, { year: undefined }))}</span>
          ) : null}
          {daysLate ? <span className="text-destructive">{t.followUps.late(daysLate)}</span> : null}
        </span>
      ) : null}
    </span>
  );
}

/** Why the patient comes back, with the icon and color its treatment has on the calendar. */
export function FollowUpReason({
  reason,
  service,
  details,
  note,
}: {
  reason: string;
  service?: ServiceRef | null;
  details?: ReactNode;
  note?: string | null;
}) {
  const look = service ? serviceLook(service) : null;
  const Icon = look?.Icon ?? SERVICE_ICON_COMPONENTS.tooth;
  return (
    <span className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden
        className="bg-secondary text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg"
        style={look ? { backgroundColor: look.ground, color: look.text } : undefined}
      >
        <Icon className="size-6.5" />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span>{reason}</span>
        {details ? <span className="text-muted-foreground text-xs">{details}</span> : null}
        {note ? <span className="text-xs">« {note} »</span> : null}
      </span>
    </span>
  );
}

/** Title of a group of the list, such as the late ones. */
export function GroupTitle({ children, count, late }: { children: ReactNode; count: number; late?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2 text-xs font-semibold", late && "text-destructive")}>
      {children}
      <span className="text-muted-foreground font-medium tabular-nums">{count}</span>
    </span>
  );
}
