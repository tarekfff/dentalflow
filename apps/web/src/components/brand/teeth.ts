/*
 * The dental arch, DentalFlow's own drawing. A clinic day of eight hours is 32 quarter-hours,
 * and a mouth has 32 teeth: one tooth stands for a quarter of an hour. The upper arch is the
 * morning, from 8:00 to 12:00, and the lower one the afternoon, from 13:00 to 17:00. A gap in
 * the schedule is a missing tooth. Teeth are seen from above, as on a dentist's chart.
 */

/** Half an arch, from the wisdom tooth to the front: width along the arch and depth, in mm. */
const HALF = [
  { kind: "molar", width: 9, depth: 10 },
  { kind: "molar", width: 10, depth: 11 },
  { kind: "molar", width: 10.5, depth: 11 },
  { kind: "premolar", width: 7.2, depth: 9.4 },
  { kind: "premolar", width: 7.2, depth: 9.4 },
  { kind: "canine", width: 7.6, depth: 8.4 },
  { kind: "incisor", width: 7, depth: 7 },
  { kind: "incisor", width: 8.6, depth: 7.4 },
] as const;
const ARCH = [...HALF, ...HALF.toReversed()];
const ARCH_WIDTH = ARCH.reduce((sum, t) => sum + t.width, 0);

export const TEETH_PER_ARCH = ARCH.length;
export type ToothKind = (typeof HALF)[number]["kind"];

/** Drawn in a box from -10 to 10, with the cheek side at the top. */
export const TOOTH_SHAPES: Record<ToothKind, { outline: string; lines: string }> = {
  incisor: {
    outline: "M-9.600-4.500C-9.600-8.500-6-10 0-10S9.600-8.500 9.600-4.500C9.600 1 6.500 10 0 10S-9.600 1-9.600-4.500Z",
    lines: "M-5.500-3.800C-2-2.400 2-2.400 5.500-3.800",
  },
  canine: {
    outline: "M0-10C4-10 9.600-5.500 9.600-1.500 9.600 4 5 10 0 10S-9.600 4-9.600-1.500C-9.600-5.500-4-10 0-10Z",
    lines: "M0-5.500V3M-4.500.5 0-2 4.500.5",
  },
  premolar: {
    outline: "M0-10C6-10 9.600-6.500 9.600-2.500 9.600 0 8.800 1.500 8.800 4 8.800 8 5 10 0 10S-8.800 8-8.800 4C-8.800 1.500-9.600 0-9.600-2.500-9.600-6.500-6-10 0-10Z",
    lines: "M-4.500.8C-2 2.200 2 2.200 4.500.8M-6-1 -4.500.8-5.500 3M6-1 4.500.8 5.500 3",
  },
  molar: {
    outline:
      "M-4.500-9.800C-2-9.800-1.500-9 0-9S2-9.800 4.500-9.800C8-9.800 9.800-7.500 9.800-4.500 9.800-2 9.200-1.500 9.200 0S9.800 2.500 9.800 5C9.800 8 7.500 9.800 4.500 9.800 2 9.800 1.500 9.200 0 9.200S-2 9.800-4.500 9.800C-7.500 9.800-9.800 8-9.800 5-9.800 2.500-9.200 1.500-9.200 0S-9.800-2-9.800-4.500C-9.800-7.500-8-9.800-4.500-9.800Z",
    lines: "M0-6C.8-3.500-.8-2 0 0S-.8 4 0 6.200M-6 .8C-3.500-.6-2 .6 0 0S3.500-.8 6 .6",
  },
};

export interface Tooth {
  kind: ToothKind;
  x: number;
  y: number;
  /** Degrees; the cheek side then points out of the mouth. */
  angle: number;
  width: number;
  depth: number;
}

export interface MouthShape {
  width: number;
  height: number;
  /** One path per arch, along the middle of its teeth. */
  gums: [string, string];
  gumWidth: number;
  /** Clockwise from the start of the morning, 32 of them. */
  teeth: Tooth[];
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Lays the 32 teeth around a mouth that fills this box. */
export function mouthShape(
  width: number,
  height: number,
  { depth = 1, square = 2.6, corner = 0.12 }: { depth?: number; square?: number; corner?: number } = {},
): MouthShape {
  const curve = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / square);
  // The gum's width depends on the scale of the teeth, which depends on the length of the arch.
  let unit = 0;
  let arches: { x: number; y: number }[][] = [];
  for (let pass = 0; pass < 4; pass++) {
    const inset = (12.6 * depth * unit) / 2;
    const rx = width / 2 - inset;
    const ry = height / 2 - inset;
    arches = [Math.PI, 0].map((from) =>
      Array.from({ length: 401 }, (_, i) => {
        const a = from + corner + ((Math.PI - 2 * corner) * i) / 400;
        return { x: width / 2 + rx * curve(Math.cos(a)), y: height / 2 + ry * curve(Math.sin(a)) };
      }),
    );
    unit = lengthOf(arches[0]!) / ARCH_WIDTH;
  }

  const teeth = arches.flatMap((points) => {
    let at = 0;
    return ARCH.map(({ kind, width, depth: d }) => {
      const start = pointAt(points, at * unit);
      const end = pointAt(points, (at + width) * unit);
      const middle = pointAt(points, (at + width / 2) * unit);
      at += width;
      return {
        kind,
        x: round(middle.x),
        y: round(middle.y),
        angle: round((Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI),
        width: round(width * unit * 0.92),
        depth: round(d * unit * depth),
      };
    });
  });
  const gums = arches.map(
    (points) =>
      `M${points
        .filter((_, i) => i % 5 === 0)
        .map((p) => `${round(p.x)} ${round(p.y)}`)
        .join("L")}`,
  ) as [string, string];
  return { width, height, gums, gumWidth: round(12.6 * depth * unit), teeth };
}

function lengthOf(points: { x: number; y: number }[]) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y);
  return sum;
}

function pointAt(points: { x: number; y: number }[], distance: number) {
  let left = distance;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= step) return { x: a.x + ((b.x - a.x) * left) / step, y: a.y + ((b.y - a.y) * left) / step };
    left -= step;
  }
  return points[points.length - 1]!;
}

/** Minutes after midnight at the start of a tooth's quarter-hour. */
export const toothMinute = (index: number) =>
  index < TEETH_PER_ARCH ? 8 * 60 + index * 15 : 13 * 60 + (index - TEETH_PER_ARCH) * 15;

/** Logo: the arch on its side is a D. Five teeth, and the blue one is the next appointment. */
export const LOGO_TEETH = [
  { kind: "molar", x: 29, y: 12, angle: 0, size: 0.92 },
  { kind: "premolar", x: 47, y: 18.5, angle: 50, size: 0.84 },
  { kind: "canine", x: 53.5, y: 34, angle: 95, size: 0.76 },
  { kind: "premolar", x: 45, y: 48, angle: 145, size: 0.8 },
  { kind: "molar", x: 28.5, y: 53, angle: 180, size: 0.86 },
] as const;
