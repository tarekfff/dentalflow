/** What each plan costs and how many dentists it covers. Texts are in i18n/fr-landing.ts, in this order. */
export const PLANS = [
  { id: "solo", monthly: 2500, maxDentists: 1 },
  { id: "cabinet", monthly: 4500, maxDentists: 3 },
  { id: "clinique", monthly: 6500, maxDentists: Infinity },
] as const;

/** Paying for a year gives two months free. */
export const MONTHS_PAID_PER_YEAR = 10;

export function planIndexFor(dentists: number) {
  return PLANS.findIndex((plan) => dentists <= plan.maxDentists);
}
