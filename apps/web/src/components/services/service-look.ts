import type { ComponentType } from "react";
import { SERVICE_ICONS, type ServiceIconKey } from "@dentalflow/validation";
import { SERVICE_ICON_COMPONENTS } from "./service-icons";

/*
 * The one place that decides how a treatment looks. Booking pages, calendar, follow-ups,
 * settings and the home page all ask here, so a change shows everywhere.
 */

/** Any treatment the API returns; `icon` is what the clinic picked, null to find it from the name. */
export interface ServiceRef {
  name: string;
  icon?: string | null;
}

export interface ServiceLook {
  key: ServiceIconKey;
  Icon: ComponentType<{ className?: string }>;
  /** Soft ground of the treatment's cards, and the text on it. */
  ground: string;
  text: string;
}

const HUES: Record<ServiceIconKey, number> = {
  exam: 255,
  control: 152,
  scaling: 200,
  cleaning: 180,
  whitening: 95,
  filling: 295,
  rootCanal: 310,
  extraction: 12,
  crown: 330,
  bridge: 235,
  denture: 350,
  implant: 275,
  braces: 340,
  gums: 5,
  child: 125,
  xray: 220,
  emergency: 20,
  tooth: 200,
};

/** Common treatments, found by a word of their name (without accents). First match wins. */
const WORDS: [RegExp, ServiceIconKey][] = [
  [/urgence|douleur/, "emergency"],
  [/enfant|pedo/, "child"],
  [/radio|scanner|panoramique/, "xray"],
  [/consult/, "exam"],
  [/controle|examen|bilan|visite/, "control"],
  [/detartr/, "scaling"],
  [/nettoy|polissage|brossage|hygiene/, "cleaning"],
  [/blanchi|facette|esthet/, "whitening"],
  [/devital|canal|endo/, "rootCanal"],
  [/plomb|carie|obturation|composite/, "filling"],
  [/extract|sagesse|chirurg/, "extraction"],
  [/implant/, "implant"],
  [/couronne/, "crown"],
  [/bridge/, "bridge"],
  [/prothese|dentier/, "denture"],
  [/ortho|appareil|gouttiere|bague/, "braces"],
  [/gencive|parodont|surfacage/, "gums"],
];

/** The icon a treatment gets from its name alone. */
export function iconFromName(name: string): ServiceIconKey {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return WORDS.find(([words]) => words.test(plain))?.[1] ?? "tooth";
}

export function serviceLook({ name, icon }: ServiceRef): ServiceLook {
  const key = SERVICE_ICONS.find((k) => k === icon) ?? iconFromName(name);
  const hue = HUES[key];
  // Yellows look muddy unless they are lighter.
  const strong = hue > 80 && hue < 135 ? "0.87 0.17" : "0.74 0.15";
  return {
    key,
    Icon: SERVICE_ICON_COMPONENTS[key],
    ground: `color-mix(in oklab, oklch(${strong} ${hue}) 20%, var(--card))`,
    text: `color-mix(in oklab, oklch(0.5 0.13 ${hue}) 85%, var(--foreground))`,
  };
}
