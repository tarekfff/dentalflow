import { LOGO_TEETH, TOOTH_SHAPES } from "@/components/brand/teeth";
import { t } from "@/i18n/fr";
import { cn } from "@/lib/utils";

/** A dental arch on its side draws the D of DentalFlow. The blue tooth is the next appointment. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("bg-ink flex size-8 shrink-0 items-center justify-center rounded-[0.6rem]", className)}
    >
      <LogoDrawing className="size-[76%]" />
    </span>
  );
}

/** The mark alone. Its teeth take the text color. */
export function LogoDrawing({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("text-white", className)}>
      <path d="M10 9V56" stroke="currentColor" strokeWidth="12" strokeLinecap="round" />
      {LOGO_TEETH.map(({ kind, x, y, angle, size }, i) => (
        <path
          key={angle}
          d={TOOTH_SHAPES[kind].outline}
          transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}
          fill={i === 1 ? "#4da2ff" : "currentColor"}
        />
      ))}
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-brand text-xl leading-none font-bold tracking-tight">{t.app.name}</span>
    </span>
  );
}
