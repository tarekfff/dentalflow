import { cn } from "@/lib/utils";

/** "Dr Karim Benali" gives "KB". */
export function initials(name: string): string {
  return name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** Initials on a soft tint; pass a dentist's color to tint it with theirs. */
export function PersonAvatar({ name, color, className }: { name: string; color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold select-none",
        className,
      )}
      style={
        color
          ? {
              backgroundColor: `color-mix(in oklab, ${color} 16%, var(--card))`,
              color: `color-mix(in oklab, ${color} 72%, var(--foreground))`,
            }
          : undefined
      }
    >
      {initials(name)}
    </span>
  );
}
