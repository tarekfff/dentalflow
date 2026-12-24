import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TEETH_PER_ARCH, TOOTH_SHAPES, toothMinute, type MouthShape, type Tooth } from "./teeth";

/** One tooth, placed on its arch. It grows out of the gum, in order. */
export function ToothMark({
  tooth,
  order = 0,
  label,
  fresh = false,
  className,
}: {
  tooth: Tooth;
  order?: number;
  label?: string;
  /** Just booked: in blue. */
  fresh?: boolean;
  className?: string;
}) {
  const { outline, lines } = TOOTH_SHAPES[tooth.kind];
  return (
    <g className={cn("tooth", className)} style={{ "--i": order } as CSSProperties}>
      <g transform={placed(tooth)}>
        <path d={outline} fill={fresh ? "var(--highlight)" : "var(--enamel)"} />
        {label ? null : (
          <path
            d={lines}
            fill="none"
            stroke={fresh ? "white" : "var(--ink)"}
            strokeOpacity={fresh ? 0.6 : 0.28}
            strokeWidth={1.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
      {label ? (
        <text
          x={tooth.x}
          y={tooth.y}
          dy="0.35em"
          textAnchor="middle"
          fontSize={tooth.width * (label.length > 3 ? 0.33 : 0.42)}
          fill={fresh ? "white" : "var(--ink)"}
          className="font-display font-bold"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** Where a tooth is missing. */
export function Socket({ tooth }: { tooth: Tooth }) {
  return (
    <path
      d={TOOTH_SHAPES[tooth.kind].outline}
      transform={placed({ ...tooth, width: tooth.width * 0.84, depth: tooth.depth * 0.84 })}
      fill="var(--gum-deep)"
    />
  );
}

const placed = ({ x, y, angle, width, depth }: Tooth) =>
  `translate(${x} ${y}) rotate(${angle}) scale(${Math.round(width * 50) / 1000} ${Math.round(depth * 50) / 1000})`;

/** The two arches, with whatever `draw` puts at each of the 32 places. */
export function Mouth({
  shape,
  draw,
  className,
}: {
  shape: MouthShape;
  draw: (tooth: Tooth, index: number) => ReactNode;
  className?: string;
}) {
  return (
    <svg viewBox={`0 0 ${shape.width} ${shape.height}`} className={cn("overflow-visible", className)}>
      {shape.gums.map((gum, arch) => (
        <g key={gum} className={arch === 0 ? "arch-upper" : "arch-lower"}>
          <path d={gum} fill="none" stroke="var(--gum)" strokeWidth={shape.gumWidth} strokeLinecap="round" />
          {shape.teeth
            .slice(arch * TEETH_PER_ARCH, (arch + 1) * TEETH_PER_ARCH)
            .map((tooth, i) => draw(tooth, arch * TEETH_PER_ARCH + i))}
        </g>
      ))}
    </svg>
  );
}

/** "9 h" on the first tooth of each hour. */
export function hourLabel(index: number): string | undefined {
  const minute = toothMinute(index);
  return minute % 60 === 0 ? `${minute / 60}h` : undefined;
}
