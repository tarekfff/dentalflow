"use client";

import { axisTicks, formatShort } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { Plot, type PlotPoint } from "./plot";

export interface Column extends PlotPoint {
  value: number;
  /** Written above the highest column. */
  display: string;
}

/** One value over time. The highest column stands out and carries its number. */
export function ColumnChart({ label, columns, className }: { label: string; columns: Column[]; className?: string }) {
  const highest = Math.max(...columns.map((c) => c.value));
  const ticks = axisTicks(highest);
  const max = ticks[ticks.length - 1];
  const peak = highest > 0 ? columns.findIndex((c) => c.value === highest) : -1;
  return (
    // Room above for the number of a column that reaches the top.
    <Plot
      label={label}
      points={columns}
      ticks={ticks.map((value) => ({ value, label: formatShort(value) }))}
      position={(i) => (i + 0.5) / columns.length}
      className={cn("mt-5", className)}
    >
      {(active) => (
        <div aria-hidden className="absolute inset-0 flex">
          {columns.map((c, i) => (
            <div key={c.key} className="relative flex min-w-0 flex-1 items-end justify-center px-px">
              {i === peak && active === null ? (
                <span
                  className="absolute font-semibold whitespace-nowrap tabular-nums"
                  style={{ bottom: `calc(${(c.value / max) * 100}% + 6px)` }}
                >
                  {c.display}
                </span>
              ) : null}
              <span
                className={cn(
                  "grow-up w-full max-w-7 rounded-t-md transition-colors",
                  (active === null ? i === peak : i === active) ? "bg-primary" : "bg-primary/30",
                )}
                style={{
                  height: `${(c.value / max) * 100}%`,
                  animationDelay: `${Math.round((i / columns.length) * 350)}ms`,
                }}
              />
            </div>
          ))}
        </div>
      )}
    </Plot>
  );
}
