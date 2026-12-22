import type { ReactNode } from "react";

/** The molar of the logo, on a 24 unit grid. */
const MOLAR =
  "M12 5.6C10.4 4.3 8.6 3.4 6.9 3.6 4.3 3.9 2.9 6.2 3.2 9c.2 2.1 1.2 3.4 1.7 5.3.5 1.8.5 6.3 2.6 6.3 2.4 0 1.7-6 4.5-6s2.1 6 4.5 6c2.1 0 2.1-4.5 2.6-6.3.5-1.9 1.5-3.2 1.7-5.3.3-2.8-1.1-5.1-3.7-5.4-1.7-.2-3.5.7-5.1 2Z";

function Molar({ x, y, size, clip }: { x: number; y: number; size: number; clip: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 24})`}>
      <clipPath id={clip}>
        <path d={MOLAR} />
      </clipPath>
      <path d={MOLAR} fill="white" />
      <g clipPath={`url(#${clip})`}>
        <path d="M17 2c2 5 .5 9-1.5 12.5-.6 2 .3 5 1.5 8h6V2Z" className="fill-primary" opacity="0.16" />
        <path
          d="M5.6 8.600c.2-1.5 1-2.4 2.3-2.6"
          stroke="var(--primary)"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path d={MOLAR} fill="none" stroke="var(--ink)" strokeWidth="1.05" strokeLinejoin="round" />
    </g>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 160 112" fill="none" strokeLinecap="round" strokeLinejoin="round" className="h-full">
      {children}
    </svg>
  );
}

/** A tooth lifted from one place to the next. */
export function MoveToothIcon() {
  return (
    <Icon>
      <g transform="translate(14 34) scale(3)">
        <path d={MOLAR} stroke="var(--primary)" strokeWidth="0.8" strokeDasharray="1.6 1.7" opacity="0.7" />
      </g>
      <path d="M54 30C64 8 90 6 103 22" stroke="var(--highlight)" strokeWidth="4" />
      <path d="M104.5 10 104 23 91.5 22" stroke="var(--highlight)" strokeWidth="4" />
      <g className="in-move origin-center [transform-box:fill-box]">
        <Molar x={74} y={34} size={72} clip="molar-move" />
      </g>
    </Icon>
  );
}

/** A tooth held in a shield: its place is taken. */
export function ShieldToothIcon() {
  return (
    <Icon>
      <path
        d="M80 8c11 8 23 11 36 11 2 41-8 68-36 85-28-17-38-44-36-85 13 0 25-3 36-11Z"
        fill="var(--primary)"
        stroke="var(--ink)"
        strokeWidth="2.6"
      />
      <path d="M80 8c11 8 23 11 36 11 2 41-8 68-36 85Z" fill="var(--ink)" opacity="0.28" />
      <Molar x={52} y={24} size={56} clip="molar-shield" />
      <g className="in-pop origin-center [transform-box:fill-box]">
        <circle cx="113" cy="82" r="17" fill="var(--highlight)" stroke="var(--ink)" strokeWidth="2.6" />
        <path d="m105.5 82.5 5.5 5.5 10-11" stroke="var(--ink)" strokeWidth="4" />
      </g>
    </Icon>
  );
}

/** A tooth and the clock of its treatment. */
export function ClockToothIcon() {
  return (
    <Icon>
      <Molar x={32} y={14} size={86} clip="molar-clock" />
      <circle cx="112" cy="72" r="26" fill="white" stroke="var(--ink)" strokeWidth="2.6" />
      <path d="M112 72V51a21 21 0 1 1-21 21Z" fill="var(--highlight)" />
      <path d="M112 50v3M134 72h-3M112 94v-3M90 72h3" stroke="var(--ink)" strokeWidth="2.4" />
      <path d="M112 72H100" stroke="var(--ink)" strokeWidth="3.4" />
      <path
        d="M112 72V56"
        stroke="var(--ink)"
        strokeWidth="3.4"
        className="in-turn origin-bottom [transform-box:fill-box]"
      />
      <circle cx="112" cy="72" r="3" fill="var(--ink)" />
    </Icon>
  );
}
