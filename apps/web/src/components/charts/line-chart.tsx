"use client";

import { axisTicks, formatShort } from "@/lib/numbers";
import { LINE_COLORS } from "./line-colors";
import { Plot, type PlotPoint } from "./plot";

export interface LinePoint extends PlotPoint {
  value: number;
  /** Same moment of the period before; null when there is none. */
  previous: number | null;
}

/** This period (solid) against the one before (dashed). */
export function LineChart({ label, points, className }: { label: string; points: LinePoint[]; className?: string }) {
  const ticks = axisTicks(Math.max(...points.map((p) => Math.max(p.value, p.previous ?? 0))));
  const max = ticks[ticks.length - 1];
  const x = (i: number) => (points.length > 1 ? i / (points.length - 1) : 0.5);
  const y = (value: number) => 100 - (value / max) * 100;
  const path = (values: (number | null)[]) =>
    values.map((v, i) => `${i ? "L" : "M"}${(x(i) * 100).toFixed(2)} ${y(v ?? 0).toFixed(2)}`).join("");
  const line = path(points.map((p) => p.value));
  const compared = points.some((p) => p.previous !== null);

  return (
    <Plot
      label={label}
      points={points}
      ticks={ticks.map((value) => ({ value, label: formatShort(value) }))}
      position={x}
      className={className}
    >
      {(active) => {
        const shown = active ?? points.length - 1;
        return (
          <div aria-hidden className="absolute inset-0">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="draw-in size-full overflow-visible">
              <path d={`${line}L100 100L0 100Z`} fill="var(--primary)" fillOpacity={0.1} />
              {compared ? (
                <path
                  d={path(points.map((p) => p.previous))}
                  fill="none"
                  stroke={LINE_COLORS.previous}
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              <path
                d={line}
                fill="none"
                stroke={LINE_COLORS.current}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {active !== null ? (
              <span className="bg-input absolute inset-y-0 w-px" style={{ left: `${x(active) * 100}%` }} />
            ) : null}
            {active !== null && points[shown].previous !== null ? (
              <Dot left={x(shown)} top={y(points[shown].previous ?? 0)} color={LINE_COLORS.previous} />
            ) : null}
            <Dot left={x(shown)} top={y(points[shown].value)} color={LINE_COLORS.current} />
          </div>
        );
      }}
    </Plot>
  );
}

function Dot({ left, top, color }: { left: number; top: number; color: string }) {
  return (
    <span
      className="ring-card absolute size-2.5 -translate-1/2 rounded-full ring-2"
      style={{ left: `${left * 100}%`, top: `${top}%`, backgroundColor: color }}
    />
  );
}
