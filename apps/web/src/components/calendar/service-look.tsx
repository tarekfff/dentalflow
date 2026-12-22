import type { ComponentType } from "react";
import {
  Activity,
  Baby,
  Brush,
  ClipboardCheck,
  Crown,
  Pin,
  ScanLine,
  Siren,
  Smile,
  Sparkles,
  Stethoscope,
  Syringe,
} from "lucide-react";
import { ToothOutline } from "./tooth-outline";

export interface ServiceLook {
  Icon: ComponentType<{ className?: string }>;
  /** Soft ground of the treatment's cards, and the text and icon on it. */
  ground: string;
  text: string;
}

const look = (Icon: ServiceLook["Icon"], hue: number): ServiceLook => ({
  Icon,
  ground: `color-mix(in oklab, oklch(0.74 0.15 ${hue}) 20%, var(--card))`,
  text: `color-mix(in oklab, oklch(0.5 0.13 ${hue}) 85%, var(--foreground))`,
});

/** Common treatments, found by a word of their name (without accents). First match wins. */
const KNOWN: [RegExp, ServiceLook][] = [
  [/urgence/, look(Siren, 25)],
  [/enfant|pedo/, look(Baby, 345)],
  [/consult/, look(Stethoscope, 255)],
  [/controle|examen|bilan|visite/, look(ClipboardCheck, 152)],
  [/detartr|nettoy|polissage/, look(Brush, 200)],
  [/blanchi|facette|esthet/, look(Sparkles, 70)],
  [/plomb|carie|obturation|composite/, look(ToothOutline, 295)],
  [/extract|sagesse|chirurg/, look(Syringe, 38)],
  [/couronne|bridge|prothese/, look(Crown, 325)],
  [/implant/, look(Pin, 270)],
  [/ortho|appareil|gouttiere|bague/, look(Smile, 350)],
  [/radio|scanner|panoramique/, look(ScanLine, 225)],
  [/devital|canal|endo/, look(Activity, 15)],
];
const OTHER_HUES = [200, 255, 295, 325, 38, 70, 152];

/** The same treatment always gets the same icon and color, whatever the clinic calls it. */
export function serviceLook(name: string): ServiceLook {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const known = KNOWN.find(([words]) => words.test(plain));
  if (known) return known[1];
  const sum = [...plain].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return look(ToothOutline, OTHER_HUES[sum % OTHER_HUES.length]!);
}
