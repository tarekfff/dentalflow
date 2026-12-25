import Link from "next/link";
import { cn } from "@/lib/utils";

/** A row of mutually exclusive views, each with its own URL. */
export function SegmentedNav({
  label,
  items,
  className,
}: {
  label: string;
  items: { href: string; label: string; active: boolean; count?: number }[];
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn("bg-secondary flex w-fit max-w-full overflow-x-auto rounded-xl p-1", className)}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={cn(
            "focus-visible:ring-ring/50 rounded-lg px-3 py-1.5 sm:px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-[3px]",
            item.active ? "bg-card text-foreground shadow-surface" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
          {item.count ? (
            <span className="bg-highlight text-highlight-foreground ms-1.5 inline-flex sm:ms-2 h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums">
              {item.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
