import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

/** A half circle that fills up to `share` (0 to 1). */
export function Gauge({ share, color = "var(--primary)" }: { share: number; color?: string }) {
  const arc = "M7 50 A43 43 0 0 1 93 50";
  return (
    <svg aria-hidden viewBox="0 0 100 57" className="w-20 shrink-0">
      <path d={arc} fill="none" stroke="var(--secondary)" strokeWidth={12} strokeLinecap="round" />
      {share > 0 ? (
        <path
          d={arc}
          pathLength={100}
          fill="none"
          stroke={color}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={`${Math.min(1, share) * 100} 200`}
          className="gauge-fill"
        />
      ) : null}
    </svg>
  );
}

/** The shape of a period in a tile; the exact numbers are in the chart below it. */
export function Sparkline({ values, color = "var(--primary)" }: { values: number[]; color?: string }) {
  // Daily values jump with every closed day: five at a time show the trend.
  const size = values.length > 15 ? 5 : 1;
  const groups = Array.from({ length: Math.ceil(values.length / size) }, (_, i) =>
    values.slice(i * size, (i + 1) * size).reduce((sum, v) => sum + v, 0),
  );
  const max = Math.max(...groups, 1);
  const points = groups.map((v, i) => [(i / Math.max(1, groups.length - 1)) * 100, 38 - (v / max) * 34]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      className="draw-in h-10 w-20 shrink-0 rtl:-scale-x-100"
    >
      <path d={`${line}L100 40L0 40Z`} fill={color} fillOpacity={0.1} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Up or down since the period before. The arrow says it too, not only the color. */
export function Delta({
  change,
  text,
  goodWhen = "up",
}: {
  /** Only its sign counts. */
  change: number;
  text: string;
  goodWhen?: "up" | "down";
}) {
  const flat = change === 0;
  const good = change > 0 === (goodWhen === "up");
  const Icon = flat ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs leading-none font-semibold whitespace-nowrap tabular-nums",
        flat
          ? "bg-secondary text-muted-foreground"
          : good
            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
            : "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200",
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={2.5} />
      <span className="sr-only">{flat ? t.stats.same : change > 0 ? t.stats.up : t.stats.down}</span>
      {text}
    </span>
  );
}

/** A rounded track that fills up, with an icon at its start and its name on it. */
export function PillBar({
  share,
  icon,
  label,
  value,
  detail,
  ground = "var(--accent)",
}: {
  /** Out of the longest bar, 0 to 1. */
  share: number;
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
  ground?: string;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="bg-muted relative flex h-11 items-center overflow-hidden rounded-full">
        <span
          aria-hidden
          className="grow-along absolute inset-y-0 start-0 min-w-11 rounded-full"
          style={{ width: `${share * 100}%`, backgroundColor: ground }}
        />
        <span className="relative flex min-w-0 items-center gap-2.5 ps-1 pe-3">
          {icon}
          <span className="truncate font-medium">{label}</span>
        </span>
      </span>
      <span className="grid min-w-10 text-end leading-tight tabular-nums">
        <span className="font-semibold">{value}</span>
        {detail ? <span className="text-muted-foreground text-xs">{detail}</span> : null}
      </span>
    </li>
  );
}
