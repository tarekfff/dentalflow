import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Front view of upper teeth, molar to molar, in the order they stand. [width, height] */
const ROW: [number, number][] = [
  [118, 70], [122, 74], [92, 76], [90, 80], [94, 94], [84, 82], [110, 96],
  [110, 96], [84, 82], [94, 94], [90, 80], [92, 76], [122, 74], [118, 70],
];
const TOTAL = ROW.reduce((sum, [w]) => sum + w, 0);

/**
 * The edge between two sections: a row of teeth in the color of the one they belong to.
 * They grow while the page scrolls (landing.css).
 */
export function Bite({ side, className }: { side: "upper" | "lower"; className?: string }) {
  let x = 0;
  return (
    <div aria-hidden className={cn("bite-row pointer-events-none h-16 overflow-clip md:h-24", className)}>
      <svg
        viewBox={`0 0 ${TOTAL} 100`}
        preserveAspectRatio="xMidYMin slice"
        className={cn("h-full w-full", side === "lower" && "-scale-y-100")}
      >
        {[-1, 0, 1].flatMap((copy) => {
          x = copy * TOTAL;
          return ROW.map(([w, h], i) => {
            const from = x + 1.5;
            const to = (x += w) - 1.5;
            const corner = w * 0.34;
            return (
              <path
                key={`${copy}-${i}`}
                style={{ "--i": Math.abs(i - 6.5) } as CSSProperties}
                fill="currentColor"
                d={`M${from}-4H${to}V${h - corner}C${to} ${h - 8} ${to - corner * 0.5} ${h} ${to - corner} ${h}Q${(from + to) / 2} ${h - 5} ${from + corner} ${h}C${from + corner * 0.5} ${h} ${from} ${h - 8} ${from} ${h - corner}Z`}
              />
            );
          });
        })}
      </svg>
    </div>
  );
}
