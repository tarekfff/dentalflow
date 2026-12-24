import type { ReactNode } from "react";
import { Mouth, ToothMark, hourLabel } from "@/components/brand/mouth";
import { mouthShape } from "@/components/brand/teeth";
import { cn } from "@/lib/utils";

const SHAPES = [
  { shape: mouthShape(1440, 760), show: "max-md:hidden" },
  { shape: mouthShape(390, 620, { depth: 0.86, square: 2.7 }), show: "md:hidden" },
];

/** The end of the page: a full day. The mouth opens on the last words as they come into view. */
export function ClosingMouth({ children }: { children: ReactNode }) {
  return (
    <div className="mouth-stage relative mx-auto grid max-w-[90rem]">
      {SHAPES.map(({ shape, show }) => (
        <Mouth
          key={shape.width}
          shape={shape}
          className={cn("bite-open pointer-events-none relative z-10 col-start-1 row-start-1 w-full", show)}
          draw={(tooth, i) => <ToothMark key={i} tooth={tooth} label={hourLabel(i)} />}
        />
      ))}
      <div className="mouth-words col-start-1 row-start-1 flex flex-col items-center justify-center px-[19%] text-center">
        {children}
      </div>
    </div>
  );
}
