import { z } from 'zod';

/** Rolling periods, ending today. Each is compared with the one just before it. */
export const REPORT_PERIODS = ['7d', '30d', '90d', '12m'] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

export const reportQuerySchema = z.object({ period: z.enum(REPORT_PERIODS).default('30d') });
export type ReportQuery = z.output<typeof reportQuerySchema>;

/** Numbers of the clinic over a period. Rates go from 0 to 1, or null when there is nothing to count. */
export interface OverviewFigures {
  /** Every visit that was not cancelled. */
  visits: number;
  completed: number;
  noShows: number;
  cancelled: number;
  newPatients: number;
  /** Missed visits out of those whose outcome is known. */
  noShowRate: number | null;
  /** Booked time, breaks included, out of the dentists' working hours. */
  fillRate: number | null;
}

export interface OverviewPoint {
  /** First day of the bar, "YYYY-MM-DD": a day, a week or a month depending on the period. */
  date: string;
  visits: number;
  completed: number;
  noShows: number;
  cancelled: number;
  newPatients: number;
}

export interface OverviewReportDto {
  period: ReportPeriod;
  from: string;
  to: string;
  current: OverviewFigures;
  /** Null when the clinic has no visits in the period before. */
  previous: OverviewFigures | null;
  totalPatients: number;
  series: OverviewPoint[];
  /** Most booked first. */
  services: { id: string; name: string; icon: string | null; visits: number }[];
  dentists: { id: string; displayName: string; color: string; visits: number; fillRate: number | null }[];
  sources: { online: number; staff: number };
  /** Visits by ISO weekday and local hour; empty hours are left out. */
  hours: { weekday: number; hour: number; visits: number }[];
}

/**
 * Money figures come from the clinic's own prices: they are the value of the
 * treatments done, not the money received. Amounts are whole dinars.
 */
export interface FinanceReportDto {
  period: ReportPeriod;
  from: string;
  to: string;
  /** False until the owner gives at least one treatment a price. */
  hasPrices: boolean;
  /** Value of the completed visits. */
  value: number;
  pricedVisits: number;
  /** Completed visits whose treatment has no price: not in any amount. */
  unpricedVisits: number;
  averagePerVisit: number | null;
  /** Null when the clinic has no completed visits with a price in the period before. */
  previous: { value: number; averagePerVisit: number | null } | null;
  /** `previous` is the same moment of the period before. */
  series: { date: string; value: number; previous: number }[];
  services: {
    id: string;
    name: string;
    icon: string | null;
    price: number | null;
    visits: number;
    value: number;
  }[];
  dentists: { id: string; displayName: string; color: string; visits: number; value: number }[];
  /** Pending and confirmed visits of the next 30 days. */
  upcoming: { visits: number; value: number };
  /** Visits the patient missed during the period. */
  missed: { visits: number; value: number };
  /** Products, from the prices the clinic pays. Null without the stock feature or without prices. */
  stock: { used: number; bought: number } | null;
}
