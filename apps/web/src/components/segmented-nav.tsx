import Link from "next/link";
import { cn } from "@/lib/utils";

/** A row of mutually exclusive views, each with its own URL. */
export function SegmentedNav({
  label,
  items,
  className,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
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
            "focus-visible:ring-ring/50 rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-[3px]",
            item.active ? "bg-card text-foreground shadow-surface" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
