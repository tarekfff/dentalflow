"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * What the charts share: a ground with round steps, dates below, and a tooltip that
 * follows the pointer, a finger or the arrow keys.
 */

export interface TooltipRow {
  label: string;
  value: string;
  /** Color of the mark this row explains. */
  color?: string;
  dashed?: boolean;
}

export interface PlotPoint {
  key: string;
  /** Under the axis. */
  label: string;
  /** First line of the tooltip. */
  title: string;
  rows: TooltipRow[];
}

/** At most this many dates under the axis, so that they never touch on a phone. */
const MAX_LABELS = 4;

export function Plot({
  label,
  points,
  ticks,
  position,
  className,
  children,
}: {
  label: string;
  points: PlotPoint[];
  ticks: { value: number; label: string }[];
  /** Where a point sits across the plot, from 0 to 1. */
  position: (index: number) => number;
  className?: string;
  children: (active: number | null) => ReactNode;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = ticks[ticks.length - 1].value;
  const step = Math.ceil(points.length / MAX_LABELS);
  const last = points.length - 1;

  const nearest = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(position(i) - x) < Math.abs(position(best) - x)) best = i;
    });
    setActive(best);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const current = active ?? last;
    const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last }[event.key];
    if (event.key === "Escape") setActive(null);
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  };

  const point = active === null ? null : points[active];
  const x = active === null ? 0 : position(active);

  return (
    // Time runs from left to right in every language of the app.
    <div dir="ltr" className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-xs">
      <div aria-hidden className={cn("text-muted-foreground relative h-56 tabular-nums", className)}>
        {/* Keeps the column as wide as its longest number. */}
        <span className="invisible grid">
          {ticks.map((tick) => (
            <span key={tick.value} className="h-0">
              {tick.label}
            </span>
          ))}
        </span>
        {ticks.map((tick) => (
          <span
            key={tick.value}
            className="absolute end-0 translate-y-1/2 leading-none"
            style={{ bottom: `${(tick.value / max) * 100}%` }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div
        role="group"
        aria-label={label}
        tabIndex={0}
        className={cn(
          "focus-visible:ring-ring/50 relative h-56 touch-pan-y rounded-md outline-none focus-visible:ring-[3px]",
          className,
        )}
        onPointerMove={nearest}
        onPointerDown={nearest}
        onPointerLeave={() => setActive(null)}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setActive(last);
        }}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        {ticks.map((tick) => (
          <span
            key={tick.value}
            aria-hidden
            className={cn("absolute inset-x-0 h-px", tick.value === 0 ? "bg-input" : "bg-border")}
            style={{ bottom: `${(tick.value / max) * 100}%` }}
          />
        ))}
        {children(active)}
        {point ? (
          <div
            role="status"
            className="bg-ink text-ink-foreground shadow-raised pointer-events-none absolute top-0 z-10 grid w-max max-w-56 gap-1.5 rounded-xl px-3 py-2.5 transition-[left] duration-150"
            style={{ left: `${x * 100}%`, transform: `translateX(${x > 0.5 ? "calc(-100% - 14px)" : "14px"})` }}
          >
            <span className="text-ink-muted first-letter:uppercase">{point.title}</span>
            {point.rows.map((row, i) => (
              <span key={row.label} className="flex items-center gap-2">
                {row.color ? (
                  <span
                    className={cn("w-3 shrink-0 border-t-2", row.dashed && "border-dashed")}
                    style={{ borderColor: row.color }}
                  />
                ) : null}
                <span className={cn("font-semibold tabular-nums", i === 0 && "text-sm")}>{row.value}</span>
                <span className="text-ink-muted">{row.label}</span>
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div aria-hidden className="text-muted-foreground relative col-start-2 mt-2.5 h-4">
        {points.map((p, i) =>
          (last - i) % step === 0 ? (
            <span
              key={p.key}
              className={cn(
                "absolute whitespace-nowrap first-letter:uppercase",
                position(i) === 0 ? "" : position(i) === 1 ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ left: `${position(i) * 100}%` }}
            >
              {p.label}
            </span>
          ) : null,
        )}
      </div>
      {/* A table ignores the size of sr-only, so a box around it has to hide it. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {points.map((p) => (
              <tr key={p.key}>
                <th scope="row">{p.title}</th>
                <td>{p.rows.map((row) => `${row.value} ${row.label}`).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
