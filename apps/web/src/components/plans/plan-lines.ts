import { PLAN_FEATURES, type PlanDto, type PlanFeature, type PlanOfferDto } from "@dentalflow/validation";
import { t } from "@/i18n/fr";

const l = t.plans;

export interface PlanLines {
  intro: string;
  lines: { text: string; soon: boolean }[];
}

const atLeast = (max: number | null, other: number | null) => max === null || (other !== null && max >= other);

/** The plan has everything of the other one, so its list can start from there. */
function extendsPlan(plan: PlanDto, other: PlanDto): boolean {
  return (
    other.features.every((f) => plan.features.includes(f)) &&
    atLeast(plan.maxDentists, other.maxDentists) &&
    atLeast(plan.maxReceptionists, other.maxReceptionists)
  );
}

/** What to list under a plan, written from what it really includes. */
export function planLines({ plans, comingSoon }: Pick<PlanOfferDto, "plans" | "comingSoon">, index: number): PlanLines {
  const plan = plans[index]!;
  const before = index > 0 ? plans[index - 1]! : undefined;
  const base = before && extendsPlan(plan, before) ? before : undefined;

  const added = PLAN_FEATURES.filter((f) => plan.features.includes(f) && !base?.features.includes(f));
  const line = (f: PlanFeature) => ({ text: l.lines.features[f], soon: comingSoon.includes(f) });
  const text = (line: string) => ({ text: line, soon: false });

  const lines = [
    ...(base ? [] : [text(l.lines.calendar), text(l.lines.patients)]),
    ...(plan.maxDentists === null
      ? base?.maxDentists === null
        ? []
        : [text(l.lines.anyDentists)]
      : plan.maxDentists > 1 && (base?.maxDentists ?? 1) === 1
        ? [text(l.lines.sideBySide)]
        : []),
    ...(plan.maxReceptionists !== null
      ? plan.maxReceptionists === base?.maxReceptionists
        ? []
        : [text(l.lines.receptionists(plan.maxReceptionists))]
      : base && base.maxReceptionists !== null
        ? [text(l.lines.anyReceptionists)]
        : []),
    ...added.map(line),
  ];
  const intro = base
    ? lines.length > 0
      ? l.allOfAnd(base.name)
      : l.allOf(base.name)
    : index === 0
      ? l.essentials
      : l.includes;
  // What works today comes first.
  return { intro, lines: [...lines.filter((x) => !x.soon), ...lines.filter((x) => x.soon)] };
}
