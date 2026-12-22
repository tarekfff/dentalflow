import type { ReactNode } from "react";
import { MOLAR } from "@/components/calendar/tooth-outline";
import { cn } from "@/lib/utils";

const LINE = { stroke: "var(--ink)", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The booking pages' little host: the molar of the logo, with a face. `behind` is drawn under it. */
function Scene({ behind, children, className }: { behind?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 220 140" fill="none" className={cn("mx-auto h-32", className)}>
      <path
        d="M38 96C20 74 34 40 66 38c18-1 22-20 48-22 30-2 34 20 54 26 28 8 34 42 14 60-14 13-44 12-72 12s-58 0-72-18Z"
        fill="var(--primary)"
        opacity="0.13"
      />
      <ellipse cx="110" cy="129" rx="46" ry="5" fill="var(--ink)" opacity="0.12" />
      {behind}
      <g transform="translate(64 34) scale(3.85)">
        <path d={MOLAR} fill="white" />
        <path
          d="M17.4 3.9c2 1.6 2.6 4 2 6.6-.5 2.2-1.6 3.6-2 5.6-.4 1.8-.7 3.5-1.5 4.4 2.4-.2 2.3-4.6 2.8-6.2.5-1.9 1.5-3.2 1.7-5.3.2-2.5-1-4.6-3-5.100Z"
          fill="var(--primary)"
          opacity="0.18"
        />
        <path d={MOLAR} stroke="var(--ink)" strokeWidth="0.85" strokeLinejoin="round" />
      </g>
      <circle cx="97" cy="71" r="3" fill="var(--ink)" />
      <circle cx="123" cy="71" r="3" fill="var(--ink)" />
      <path d="M103 78c4 5 10 5 14 0" {...LINE} strokeWidth="2.8" />
      <circle cx="89" cy="78" r="4" fill="var(--highlight)" opacity="0.55" />
      <circle cx="131" cy="78" r="4" fill="var(--highlight)" opacity="0.55" />
      {children}
    </svg>
  );
}

/** Choosing a treatment: a toothbrush in hand. */
export function BrushScene({ className }: { className?: string }) {
  return (
    <Scene className={className}>
      <path d="M79 84C68 88 62 84 58 78" {...LINE} />
      <path d="M141 84c10 3 17 0 21-6" {...LINE} />
      <g transform="rotate(14 166 72)">
        <rect x="161.5" y="40" width="9" height="74" rx="4.5" fill="var(--highlight)" {...LINE} strokeWidth="2.6" />
        <rect x="170.5" y="42" width="11" height="24" rx="2.5" fill="white" {...LINE} strokeWidth="2.6" />
        <path d="M174 48.500h7M174 54h7M174 59.500h7" {...LINE} strokeWidth="1.8" />
      </g>
      <path d="M48 44v12M42 50h12M60 26v8M56 30h8" stroke="var(--highlight)" strokeWidth="3" strokeLinecap="round" />
    </Scene>
  );
}

/** Choosing a dentist: a head mirror and a notepad. */
export function DentistScene({ className }: { className?: string }) {
  return (
    <Scene className={className}>
      <path d="M78 58c20-9 44-9 64 0" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="110" cy="50" r="11" fill="var(--highlight)" {...LINE} strokeWidth="2.8" />
      <circle cx="110" cy="50" r="3.5" fill="white" />
      <path d="M79 84c-9 6-16 4-22-3" {...LINE} />
      <path d="M141 84c7 6 13 7 18 5" {...LINE} />
      <g transform="rotate(8 172 84)">
        <rect x="154" y="62" width="34" height="44" rx="5" fill="white" {...LINE} strokeWidth="2.8" />
        <rect x="164" y="57" width="14" height="9" rx="3" fill="var(--primary)" {...LINE} strokeWidth="2.4" />
        <path d="M162 78h18M162 87h18M162 96h10" stroke="var(--primary)" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </Scene>
  );
}

/** Choosing a time: a clock held up high. */
export function ClockScene({ className }: { className?: string }) {
  return (
    <Scene
      className={className}
      behind={
        <>
          <path d="M80 82C58 76 56 50 74 34M140 82c22-6 24-32 6-48" {...LINE} />
        </>
      }
    >
      <circle cx="110" cy="31" r="27" fill="white" {...LINE} />
      <path d="M110 31V10a21 21 0 0 1 21 21Z" fill="var(--highlight)" />
      <path d="M110 9v3M110 50v3M88 31h3M129 31h3" {...LINE} strokeWidth="2.4" />
      <path d="M110 31V17M110 31h11" {...LINE} />
      <circle cx="75" cy="33" r="5" fill="white" {...LINE} strokeWidth="2.8" />
      <circle cx="145" cy="33" r="5" fill="white" {...LINE} strokeWidth="2.8" />
    </Scene>
  );
}

/** It is done: a large check on a fading trail. */
export function DoneMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("relative mx-auto flex h-32 w-20 justify-center", className)}>
      <span className="from-primary/45 absolute inset-x-0 top-10 bottom-0 bg-linear-to-b to-transparent" />
      <span className="bg-primary text-primary-foreground border-card shadow-surface relative flex size-20 items-center justify-center rounded-full border-4">
        <svg viewBox="0 0 24 24" fill="none" className="size-10">
          <path
            d="m5 12.5 4.8 4.800L19.5 7.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
