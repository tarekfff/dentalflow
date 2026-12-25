import type { StockItemDto, StockLevel } from "@dentalflow/validation";
import { StatusPill } from "@/components/status-pill";
import { formatNumber } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { plural } from "@/i18n/fr-stock";

const COLOR: Record<StockLevel, string> = {
  OK: "bg-primary",
  LOW: "bg-amber-500",
  OUT: "bg-destructive",
};

const BADGE: Record<StockLevel, string> = {
  OK: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  LOW: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  OUT: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

export function LevelBadge({ level }: { level: StockLevel }) {
  return <StatusPill className={BADGE[level]}>{t.stock.levels[level]}</StatusPill>;
}

/** "64 paires" */
export const quantityOf = (n: number, unit: string) => t.stock.units(formatNumber(n), plural(unit, n));

type Stocked = Pick<StockItemDto, "quantity" | "minQuantity" | "unit" | "level">;

/** What is left, on a bar with a mark where it is time to order. */
export function StockBar({ item, className }: { item: Stocked; className?: string }) {
  const full = Math.max(item.quantity, item.minQuantity * 2.5, 1);
  return (
    <span aria-hidden className={cn("relative block h-2", className)}>
      <span className="bg-secondary block h-full overflow-hidden rounded-full">
        <span
          className={cn("grow-along block h-full rounded-full", COLOR[item.level])}
          style={{ width: `${(item.quantity / full) * 100}%` }}
        />
      </span>
      {item.minQuantity > 0 ? (
        <span
          className="bg-foreground/60 ring-card absolute -inset-y-0.5 w-0.5 rounded-full ring-1"
          style={{ insetInlineStart: `${(item.minQuantity / full) * 100}%` }}
        />
      ) : null}
    </span>
  );
}
