import { MOLAR } from "@/components/calendar/tooth-outline";
import { t } from "@/i18n/fr";
import { cn } from "@/lib/utils";

/** A molar whose roots end in a flowing line. Colors follow the text color. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-highlight text-highlight-foreground flex size-8 shrink-0 items-center justify-center rounded-[0.6rem]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[68%]">
        <path d={MOLAR} fill="currentColor" />
        <path
          d="M7 9.3c1.7-1.5 3.3-1.5 5 0s3.3 1.5 5 0"
          stroke="var(--highlight)"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight">{t.app.name}</span>
    </span>
  );
}
