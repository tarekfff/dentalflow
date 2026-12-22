import type { ComponentType, ReactNode } from "react";
import type { ServiceIconKey } from "@dentalflow/validation";
import { MOLAR } from "@/components/services/molar";

/*
 * DentalFlow's own treatment icons, in the hand of the booking pages' tooth: a white molar with a
 * dark outline, and one blue, green or gum pink part that says what is done to it. Drawn on a 32 unit grid.
 *
 * To add one: draw it here, add its key to SERVICE_ICONS in packages/validation, its hue in
 * service-look.ts and its name in i18n. Every page then has it.
 */

const INK = "var(--ink)";
const BLUE = "var(--highlight)";
const GUM = "var(--gum)";
const GREEN = "var(--primary)";
/** Top half of the molar: what a crown covers. */
const CAP =
  "M12 5.6C10.4 4.3 8.6 3.4 6.9 3.6 4.3 3.9 2.9 6.2 3.2 9c.1 1.1.4 2 .8 2.9 2.7-1.5 5.3.7 8 .7s5.3-2.2 8-.7c.4-.9.7-1.8.8-2.9.3-2.8-1.1-5.1-3.7-5.4-1.7-.2-3.5.7-5.1 2Z";

function Tooth({ x, y, scale = 1, children }: { x: number; y: number; scale?: number; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d={MOLAR} fill="white" stroke={INK} strokeWidth={2 / scale} />
      {children}
    </g>
  );
}

/** A handle or a tube: colored inside, outlined in ink. */
function Rod({ d, fill = BLUE, width = 5.4 }: { d: string; fill?: string; width?: number }) {
  return (
    <>
      <path d={d} stroke={INK} strokeWidth={width} />
      <path d={d} stroke={fill} strokeWidth={width - 3.2} />
    </>
  );
}

const Line = ({ d, color = INK, width = 2 }: { d: string; color?: string; width?: number }) => (
  <path d={d} stroke={color} strokeWidth={width} />
);

const DRAWINGS: Record<ServiceIconKey, ReactNode> = {
  // The dentist's mirror.
  exam: (
    <>
      <Tooth x={-1.5} y={7.5} />
      <Rod d="M25 15.5 28 28" />
      <circle cx="23" cy="9" r="6.5" fill="white" stroke={INK} strokeWidth="2" />
      <Line d="M20 9.5a3.2 3.2 0 0 1 3-3.3" color={GREEN} />
    </>
  ),
  control: (
    <>
      <Tooth x={0} y={0} scale={1.15} />
      <circle cx="23" cy="22.5" r="7.5" fill={GREEN} stroke={INK} strokeWidth="2" />
      <Line d="m19.7 22.7 2.4 2.4 4.3-4.8" color="white" width={2.4} />
    </>
  ),
  // The hooked scaler, and what it takes off.
  scaling: (
    <>
      <Tooth x={-2} y={8} />
      <Line d="M23.5 9.5c-1.3 2.5-3.5 3.8-6.3 3.3" width={2.4} />
      <Rod d="M29 3 24 9" fill={GREEN} />
      <circle cx="23.5" cy="18.5" r="1.9" fill={BLUE} />
      <circle cx="28" cy="22.5" r="1.5" fill={BLUE} />
      <circle cx="23.8" cy="25.5" r="1.3" fill={BLUE} />
    </>
  ),
  cleaning: (
    <>
      <Tooth x={-2} y={6.5} />
      <g transform="rotate(12 25 16)">
        <rect x="18.5" y="4.5" width="6" height="10" rx="1.5" fill="white" stroke={INK} strokeWidth="1.8" />
        <Line d="M19 8h3.5M19 11.2h3.5" width={1.3} />
        <Rod d="M25.5 4.5v23" />
      </g>
    </>
  ),
  whitening: (
    <>
      <Tooth x={-1} y={5.5} scale={1.05} />
      <path
        d="M24.5 1.5c.7 4 1.8 5.1 5.8 5.8-4 .7-5.1 1.8-5.8 5.8-.7-4-1.8-5.1-5.8-5.8 4-.7 5.1-1.8 5.8-5.8Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.6"
      />
      <path
        d="M27.5 17c.4 2.2 1 2.8 3.2 3.2-2.2.4-2.8 1-3.2 3.2-.4-2.2-1-2.8-3.2-3.2 2.2-.4 2.8-1 3.2-3.2Z"
        fill={BLUE}
      />
    </>
  ),
  filling: (
    <Tooth x={0} y={0} scale={1.33}>
      <path
        d="M7.6 7.8c1.5-1.3 2.9.4 4.4.4s2.9-1.7 4.4-.4c1.3 1.9-1.1 5.2-4.4 5.2S6.3 9.7 7.6 7.8Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.2"
      />
    </Tooth>
  ),
  rootCanal: (
    <Tooth x={0} y={0} scale={1.33}>
      <path
        d="M8.3 8.3h7.4c1.3 0 1.5 1.7 1.1 3.3-.5 1.9-.7 3.7-.9 5.4M8.3 8.3c-1.3 0-1.5 1.7-1.1 3.3.5 1.9.7 3.7.9 5.4"
        stroke={GUM}
        strokeWidth="1.9"
      />
      <path d="M8.3 7.5h7.4c1.3 0 1.7 3.4-.6 3.8-2 .3-4.2.3-6.2 0-2.3-.4-1.9-3.8-.6-3.8Z" fill={GUM} />
    </Tooth>
  ),
  // Forceps closing on the crown.
  extraction: (
    <>
      <Tooth x={4.4} y={10.2} scale={0.97} />
      <Rod d="M21.5 2.5 16 8.5c-5.5 1-9.5 3.5-9.5 9" fill={GREEN} width={5} />
      <Rod d="M10.5 2.5 16 8.5c5.5 1 9.5 3.5 9.5 9" fill={GREEN} width={5} />
      <circle cx="16" cy="8.5" r="2.6" fill={BLUE} stroke={INK} strokeWidth="1.6" />
    </>
  ),
  // The cap, just above the tooth cut to receive it.
  crown: (
    <>
      <path
        d="M8.5 23.5c1.8-.6 1.9-4.5 4-4.5h7c2.1 0 2.2 3.9 4 4.5-.8 2.8-.6 6.5-3 6.5-2.7 0-1.7-4.5-4.5-4.5s-1.8 4.5-4.5 4.5c-2.4 0-2.2-3.7-3-6.5Z"
        fill="white"
        stroke={INK}
        strokeWidth="2"
      />
      <g transform="translate(0 -2.2) scale(1.33)">
        <path d={CAP} fill={BLUE} stroke={INK} strokeWidth="1.5" />
        <path d="M6.3 8.6c.1-1.2.7-1.9 1.7-2.1" stroke="white" strokeWidth="1.4" />
      </g>
    </>
  ),
  // One false tooth held by its two neighbors.
  bridge: (
    <>
      <path d="M10 9.5h12v8.5a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3Z" fill={BLUE} stroke={INK} strokeWidth="2" />
      <Tooth x={-0.8} y={6} scale={0.62} />
      <Tooth x={17.9} y={6} scale={0.62} />
      <Line d="M2 26.5h28" color={GREEN} width={2.4} />
    </>
  ),
  denture: (
    <>
      <path
        d="M2.5 15C2.5 7.5 8 4 16 4s13.5 3.5 13.5 11c0 2-1.5 3-3.5 3H6c-2 0-3.5-1-3.5-3Z"
        fill={GUM}
        stroke={INK}
        strokeWidth="2"
      />
      <path
        d="M4.8 14.5h5.6v7.7c0 1.5-1.2 2.3-2.6 2.1-1.8-.3-3-2-3-4.3ZM21.6 14.5h5.6V20c0 2.3-1.2 4-3 4.3-1.4.2-2.6-.6-2.6-2.1ZM10.4 14.5H16v9.7a2.6 2.6 0 0 1-2.8 2.5c-1.7 0-2.8-1-2.8-2.7ZM16 14.5h5.6V24c0 1.7-1.1 2.7-2.8 2.7a2.6 2.6 0 0 1-2.8-2.5Z"
        fill="white"
        stroke={INK}
        strokeWidth="1.8"
      />
    </>
  ),
  implant: (
    <>
      <path d="M11.5 16h9l-1.6 11.5c-.4 2.6-5.4 2.6-5.8 0Z" fill={GREEN} stroke={INK} strokeWidth="2" />
      <Line d="m9.5 21.2 12.5-2.4M10.7 26.2 21 24" />
      <g transform="translate(1.6 -2) scale(1.2)">
        <path d={CAP} fill="white" stroke={INK} strokeWidth="1.7" />
      </g>
    </>
  ),
  braces: (
    <>
      <Tooth x={0} y={0} scale={1.33} />
      <Line d="M1 12.5h30" width={2.2} />
      <rect x="11" y="7.5" width="10" height="10" rx="2.5" fill={BLUE} stroke={INK} strokeWidth="2" />
      <Line d="M16 10.5v4" width={1.8} />
    </>
  ),
  gums: (
    <>
      <Tooth x={2.2} y={-1.5} scale={1.15} />
      <path
        d="M2.5 19.5c2.5-3 5.2-2.4 7 0 1.7 2.2 3.8 3 6.5 3s4.8-.8 6.5-3c1.8-2.4 4.5-3 7 0V27a3 3 0 0 1-3 3h-21a3 3 0 0 1-3-3Z"
        fill={GUM}
        stroke={INK}
        strokeWidth="2"
      />
    </>
  ),
  child: (
    <Tooth x={0} y={0} scale={1.33}>
      <circle cx="8.6" cy="9.2" r="1.15" fill={INK} />
      <circle cx="15.4" cy="9.2" r="1.15" fill={INK} />
      <path d="M9.9 11.7c1.2 1.3 3 1.3 4.2 0" stroke={INK} strokeWidth="1.3" />
      <circle cx="6.6" cy="11.9" r="1.4" fill={GUM} />
      <circle cx="17.4" cy="11.9" r="1.4" fill={GUM} />
    </Tooth>
  ),
  xray: (
    <>
      <rect x="2.5" y="2.5" width="27" height="27" rx="5" fill={GREEN} stroke={INK} strokeWidth="2" />
      <g transform="translate(5 5) scale(0.92)">
        <path d={MOLAR} fill="white" />
        <path d="M8.5 9.3h7c.8 1.5.4 3.5.1 6M8.5 9.3c-.8 1.5-.4 3.5-.1 6" stroke={GREEN} strokeWidth="1.6" />
      </g>
    </>
  ),
  emergency: (
    <>
      <Tooth x={-1.5} y={7} scale={1.05} />
      <path d="M25.5 1.5 17 13.5h5l-2 9 9.5-12.5h-5.5Z" fill={BLUE} stroke={INK} strokeWidth="1.8" />
    </>
  ),
  tooth: (
    <Tooth x={0} y={0} scale={1.33}>
      <path d="M6.2 8.8c.1-1.4.9-2.3 2.1-2.5" stroke={GREEN} strokeWidth="1.5" />
    </Tooth>
  ),
};

function draw(key: ServiceIconKey): ComponentType<{ className?: string }> {
  const Icon = ({ className }: { className?: string }) => (
    <svg
      aria-hidden
      data-service-icon={key}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {DRAWINGS[key]}
    </svg>
  );
  Icon.displayName = `ServiceIcon(${key})`;
  return Icon;
}

export const SERVICE_ICON_COMPONENTS = Object.fromEntries(
  (Object.keys(DRAWINGS) as ServiceIconKey[]).map((key) => [key, draw(key)]),
) as Record<ServiceIconKey, ComponentType<{ className?: string }>>;
