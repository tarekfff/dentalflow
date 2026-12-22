import type { CSSProperties, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { serviceLook, type ServiceRef } from "@/components/services/service-look";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

/*
 * What the booking pages are made of. The phones on the home page use the same parts,
 * so the pictures there always look like the real thing.
 */

/** Clinic name in the middle, a round button on each side, and how far along we are. */
export function BookingBar({
  title,
  step,
  steps,
  start,
  end,
}: {
  title: ReactNode;
  step?: number;
  steps?: number;
  start?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-center">
        <span>{start}</span>
        <span className="grid min-w-0">
          {title}
          {step && steps ? <span className="text-muted-foreground text-xs">{t.booking.step(step, steps)}</span> : null}
        </span>
        <span className="flex justify-end">{end}</span>
      </div>
      {step && steps ? (
        <span aria-hidden className="mx-auto flex gap-1.5">
          {Array.from({ length: steps }, (_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i + 1 === step ? "bg-highlight w-7" : i + 1 < step ? "bg-primary w-1.5" : "bg-primary/20 w-1.5",
              )}
            />
          ))}
        </span>
      ) : null}
    </div>
  );
}

/** Look of a round button of the bar. */
export const BAR_BUTTON =
  "bg-card shadow-surface hover:bg-accent focus-visible:ring-ring/50 flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px]";

/** Look of the wide buttons at the foot of a screen. */
export const WIDE_BUTTON = "h-13 w-full rounded-full text-base has-[>svg]:px-6";

/** Inside of a white row: a round icon, a name, what it is set to, and where it leads. */
export function RowContent({
  icon,
  label,
  value,
  arrow = true,
}: {
  icon?: ReactNode;
  label: ReactNode;
  value?: ReactNode;
  arrow?: boolean;
}) {
  return (
    <>
      {icon}
      <span className="grid min-w-0 flex-1 gap-0.5 text-start">
        <span className="font-semibold">{label}</span>
        {value ? <span className="text-muted-foreground text-sm">{value}</span> : null}
      </span>
      {arrow ? <ChevronRight aria-hidden className="size-4.5 shrink-0 rtl:rotate-180" /> : null}
    </>
  );
}

export const ROW = "bg-card shadow-surface flex w-full items-center gap-3.5 rounded-2xl p-3.5";

export function RoundIcon({
  children,
  style,
  className,
}: {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        "bg-accent text-primary flex size-11 shrink-0 items-center justify-center rounded-full [&_svg]:size-5",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A treatment's icon in its calendar color. */
export function ServiceIcon({ service }: { service: ServiceRef }) {
  const { Icon, ground } = serviceLook(service);
  return (
    <RoundIcon style={{ backgroundColor: ground }} className="[&_svg]:size-7.5">
      <Icon />
    </RoundIcon>
  );
}
