"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Mouth, Socket, ToothMark, hourLabel } from "@/components/brand/mouth";
import { mouthShape, toothMinute } from "@/components/brand/teeth";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.landing.hero;

/** The same mouth for a wide screen, a tablet held upright and a phone. */
const SHAPES = [
  { shape: mouthShape(1440, 800), show: "portrait:hidden" },
  { shape: mouthShape(820, 960, { depth: 0.95, square: 2.6 }), show: "landscape:hidden portrait:max-sm:hidden" },
  { shape: mouthShape(390, 680, { depth: 0.86, square: 2.7 }), show: "landscape:hidden sm:hidden" },
];

/** Free quarter-hours when the page opens. The first ones get booked by themselves. */
const GAPS = [
  { teeth: [5, 6, 7], patient: "Lina" },
  { teeth: [25, 26, 27], patient: "Omar" },
  { teeth: [21, 22], patient: "Nadia" },
  { teeth: [13, 14], patient: "Riad" },
];
const BY_THEMSELVES = 2;
const gapAt = (tooth: number) => GAPS.findIndex((gap) => gap.teeth.includes(tooth));

const clock = (tooth: number) => {
  const minute = toothMinute(tooth);
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
};

/**
 * The first screen: a clinic day as a mouth. Patients book and teeth grow into the gaps;
 * the visitor fills the last ones. Scrolling closes the mouth (landing.css).
 */
export function HeroMouth({ children }: { children: ReactNode }) {
  const [filled, setFilled] = useState<number[]>([]);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const book = (gap: number) => setFilled((now) => (now.includes(gap) ? now : [...now, gap]));
    const timers = Array.from({ length: BY_THEMSELVES }, (_, gap) =>
      setTimeout(book, still ? 0 : 2400 + gap * 2200, gap),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const left = GAPS.length - filled.length;
  const last = filled.at(-1);
  const news =
    last === undefined
      ? l.day
      : left === 0
        ? l.full
        : `${l.booked(GAPS[last]!.patient, clock(GAPS[last]!.teeth[0]!))} ${l.left(left)}`;

  return (
    <div className="hero-stage relative">
      <div className="absolute inset-0 flex items-center justify-center max-sm:portrait:pb-14">
        <div className="hero-words flex flex-col items-center text-center">
          {children}
          <p
            role="status"
            className="text-ink-muted mt-4 min-h-[4lh] max-w-[11.5rem] text-[0.9375rem] leading-snug text-balance sm:min-h-[2lh] sm:max-w-none sm:text-base"
          >
            {news}
          </p>
        </div>
      </div>
      {SHAPES.map(({ shape, show }) => (
        <Mouth
          key={shape.width}
          shape={shape}
          className={cn("bite pointer-events-none absolute inset-0 size-full px-2 sm:px-4", show)}
          draw={(tooth, i) => {
            const gap = gapAt(i);
            if (gap < 0) return <ToothMark key={i} tooth={tooth} order={i} label={hourLabel(i)} />;
            const { teeth } = GAPS[gap]!;
            const place = teeth.indexOf(i);
            if (filled.includes(gap))
              return (
                <g key={i}>
                  <Socket tooth={tooth} />
                  <ToothMark tooth={tooth} order={place} fresh label={place === 0 ? clock(i) : undefined} />
                </g>
              );
            const book = () => setFilled((now) => [...now, gap]);
            // One button per gap for the keyboard; the pointer can use any of its places.
            return (
              <g
                key={i}
                className="socket pointer-events-auto cursor-pointer outline-none"
                onClick={book}
                {...(place === 0
                  ? {
                      role: "button",
                      tabIndex: 0,
                      "aria-label": l.fill(clock(i)),
                      onKeyDown: (event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        book();
                      },
                    }
                  : { "aria-hidden": true })}
              >
                <Socket tooth={tooth} />
              </g>
            );
          }}
        />
      ))}
    </div>
  );
}
