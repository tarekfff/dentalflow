import type { CSSProperties } from "react";
import { Globe } from "lucide-react";
import type { AppointmentStatus } from "@dentalflow/validation";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { serviceLook, type ServiceRef } from "@/components/services/service-look";

/** The dot of each status; the card's own color is its treatment's. */
export const STATUS_DOT: Record<AppointmentStatus, string> = {
  PENDING: "bg-amber-500",
  CONFIRMED: "bg-sky-500",
  ARRIVED: "bg-violet-500",
  IN_TREATMENT: "bg-teal-500",
  COMPLETED: "bg-emerald-500",
  CANCELLED: "bg-zinc-400",
  NO_SHOW: "bg-red-500",
};

/** Ground and text of a visit card, from its treatment. */
export function visitColors(service: ServiceRef): CSSProperties {
  const { ground, text } = serviceLook(service);
  return { backgroundColor: ground, color: text };
}

/**
 * What a visit shows in the day and week views and on the home page. The shorter the visit,
 * the less it says: one line under 40 px, then two, then the icon, then the status.
 */
export function VisitCard({
  patient,
  service,
  time,
  status,
  online,
  height,
}: {
  patient: string;
  service: ServiceRef;
  time: string;
  status: AppointmentStatus;
  online?: boolean;
  /** Height of the card in pixels. */
  height: number;
}) {
  const { Icon } = serviceLook(service);
  const label = t.calendar.statuses[status];
  const missed = status === "NO_SHOW";
  const dot = <span title={label} className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])} />;

  if (height < 40) {
    return (
      <span className="@container flex h-full w-full min-w-0 items-center gap-1.5 px-2.5 text-xs">
        <Icon className="size-4.5 shrink-0" />
        <span className={cn("truncate font-semibold", missed && "line-through")}>{patient}</span>
        <span className="shrink-0 tabular-nums @max-[13rem]:hidden">{time}</span>
        <span className="ms-auto flex">{dot}</span>
      </span>
    );
  }

  const name = (
    <span className={cn("truncate text-[0.8125rem] leading-snug font-semibold", missed && "line-through")}>
      {patient}
    </span>
  );
  if (height < 72) {
    return (
      <span className="flex h-full w-full min-w-0 flex-col justify-center px-2.5 text-xs">
        <span className="flex items-center justify-between gap-2">
          {name}
          {dot}
        </span>
        <span className="truncate tabular-nums">{time}</span>
      </span>
    );
  }
  return (
    <span className="flex h-full w-full min-w-0 flex-col px-2.5 py-2 text-xs">
      <span className="mb-1 flex items-center gap-1.5 font-medium">
        <Icon className="size-5 shrink-0" />
        <span className="truncate">{service.name}</span>
        {height < 96 ? <span className="ms-auto flex">{dot}</span> : null}
      </span>
      {name}
      <span className="truncate tabular-nums">{time}</span>
      {height < 96 ? null : (
        <span className="mt-auto flex items-center justify-between gap-2">
          <span className="bg-card text-foreground flex min-w-0 items-center gap-1.5 rounded-full px-2 py-1 text-[0.6875rem] leading-none font-medium">
            {dot}
            <span className="truncate">{label}</span>
          </span>
          {online ? (
            <span title={t.calendar.online}>
              <Globe className="size-3.5" />
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}
