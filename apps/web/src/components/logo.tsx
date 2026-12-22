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
        <path
          d="M12 5.6C10.4 4.3 8.6 3.4 6.9 3.6 4.3 3.9 2.9 6.2 3.2 9c.2 2.1 1.2 3.4 1.7 5.3.5 1.8.5 6.3 2.6 6.3 2.4 0 1.7-6 4.5-6s2.1 6 4.5 6c2.1 0 2.1-4.5 2.6-6.3.5-1.9 1.5-3.2 1.7-5.3.3-2.8-1.1-5.1-3.7-5.4-1.7-.2-3.5.7-5.1 2Z"
          fill="currentColor"
        />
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
