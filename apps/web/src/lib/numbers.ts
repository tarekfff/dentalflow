/*
 * Written by hand rather than with Intl: the server and every browser then print the
 * same characters.
 */

const NARROW_SPACE = "\u202f";
const SPACE = "\u00a0";

/** 1234567 → "1 234 567" */
export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, NARROW_SPACE);
}

/** Whole dinars: "12 500 DA" */
export function formatMoney(n: number): string {
  return `${formatNumber(n)}${SPACE}DA`;
}

/** For axes: "1,2 M", "350 k", "80" */
export function formatShort(n: number): string {
  const digits = (value: number) => String(Math.round(value * 10) / 10).replace(".", ",");
  if (n >= 1_000_000) return `${digits(n / 1_000_000)}${SPACE}M`;
  if (n >= 1_000) return `${digits(n / 1_000)}${SPACE}k`;
  return digits(n);
}

/** 0.126 → "13 %" */
export function formatPercent(share: number): string {
  return `${Math.round(share * 100)}${SPACE}%`;
}

/** Round steps for a chart that must reach `max`, from 0 up. */
export function axisTicks(max: number, count = 5): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
