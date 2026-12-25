import { Injectable } from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import {
  addDays,
  isoWeekday,
  OPEN_STATUSES,
  zonedDate,
  zonedParts,
  zonedTimeToUtc,
  type AppointmentStatus,
  type FinanceReportDto,
  type OverviewFigures,
  type OverviewReportDto,
  type ReportPeriod,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  bucketIndex,
  reportRange,
  type DateRange,
  type ReportRange,
} from './report-period';

const UPCOMING_DAYS = 30;

const visitSelect = {
  startsAt: true,
  endsAt: true,
  bufferMinutes: true,
  status: true,
  source: true,
  serviceId: true,
  dentistId: true,
  price: true,
} as const;

/** A visit with its local date, which every count is based on. */
interface Visit {
  date: string;
  startsAt: Date;
  endsAt: Date;
  bufferMinutes: number;
  status: AppointmentStatus;
  source: 'STAFF' | 'ONLINE';
  serviceId: string;
  dentistId: string;
  price: number | null;
}

interface WorkingDentist {
  id: string;
  active: boolean;
  createdAt: Date;
  availabilities: { weekday: number; startMinute: number; endMinute: number }[];
}

/** Numbers of a clinic over a period, for the overview and the finance pages. */
@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(
    auth: AuthUser,
    period: ReportPeriod,
  ): Promise<OverviewReportDto> {
    const { organizationId } = auth;
    const { timeZone, range } = await this.range(auth, period);
    const [visits, services, dentists, patients, totalPatients] =
      await Promise.all([
        this.visits(auth, range, timeZone),
        this.prisma.service.findMany({
          where: { organizationId },
          select: { id: true, name: true, icon: true },
        }),
        this.prisma.dentist.findMany({
          where: { organizationId },
          select: {
            id: true,
            displayName: true,
            color: true,
            active: true,
            createdAt: true,
            availabilities: {
              select: { weekday: true, startMinute: true, endMinute: true },
            },
          },
          orderBy: { displayName: 'asc' },
        }),
        this.prisma.patient.findMany({
          where: {
            organizationId,
            createdAt: instants(
              { from: range.previous.from, to: range.current.to },
              timeZone,
            ),
          },
          select: { createdAt: true },
        }),
        this.prisma.patient.count({
          where: { organizationId, archivedAt: null },
        }),
      ]);
    const arrivals = patients.map((p) => zonedDate(p.createdAt, timeZone));

    const figures = (dates: DateRange): OverviewFigures => {
      const rows = visits.filter((v) => within(v.date, dates));
      const completed = count(rows, 'COMPLETED');
      const noShows = count(rows, 'NO_SHOW');
      const cancelled = count(rows, 'CANCELLED');
      return {
        visits: rows.length - cancelled,
        completed,
        noShows,
        cancelled,
        newPatients: arrivals.filter((date) => within(date, dates)).length,
        noShowRate: ratio(noShows, completed + noShows),
        fillRate: fillRate(dentists, rows, dates, timeZone),
      };
    };

    const series = range.buckets.map((date) => ({
      date,
      visits: 0,
      completed: 0,
      noShows: 0,
      cancelled: 0,
      newPatients: 0,
    }));
    const current = visits.filter((v) => within(v.date, range.current));
    for (const v of current) {
      const point = series[bucketIndex(range.buckets, v.date)];
      if (v.status === 'CANCELLED') point.cancelled += 1;
      else point.visits += 1;
      if (v.status === 'COMPLETED') point.completed += 1;
      if (v.status === 'NO_SHOW') point.noShows += 1;
    }
    for (const date of arrivals)
      if (within(date, range.current))
        series[bucketIndex(range.buckets, date)].newPatients += 1;

    const kept = current.filter((v) => v.status !== 'CANCELLED');
    const hours = new Map<string, OverviewReportDto['hours'][number]>();
    for (const v of kept) {
      const weekday = isoWeekday(v.date);
      const { hour } = zonedParts(v.startsAt, timeZone);
      const key = `${weekday}-${hour}`;
      const cell = hours.get(key) ?? { weekday, hour, visits: 0 };
      cell.visits += 1;
      hours.set(key, cell);
    }

    const before = visits.some((v) => within(v.date, range.previous));
    return {
      period,
      from: range.current.from,
      to: addDays(range.current.to, -1),
      current: figures(range.current),
      previous: before ? figures(range.previous) : null,
      totalPatients,
      series,
      services: services
        .map((s) => ({
          ...s,
          visits: kept.filter((v) => v.serviceId === s.id).length,
        }))
        .filter((s) => s.visits > 0)
        .sort((a, b) => b.visits - a.visits),
      dentists: dentists
        .map((d) => {
          const own = kept.filter((v) => v.dentistId === d.id);
          return {
            id: d.id,
            displayName: d.displayName,
            color: d.color,
            visits: own.length,
            fillRate: fillRate([d], own, range.current, timeZone),
            active: d.active,
          };
        })
        .filter((d) => d.active || d.visits > 0)
        .map(({ id, displayName, color, visits, fillRate }) => ({
          id,
          displayName,
          color,
          visits,
          fillRate,
        })),
      sources: {
        online: kept.filter((v) => v.source === 'ONLINE').length,
        staff: kept.filter((v) => v.source === 'STAFF').length,
      },
      hours: [...hours.values()].sort(
        (a, b) => a.weekday - b.weekday || a.hour - b.hour,
      ),
    };
  }

  async finance(
    auth: AuthUser,
    period: ReportPeriod,
  ): Promise<FinanceReportDto> {
    const { organizationId } = auth;
    const now = new Date();
    const { timeZone, range, today } = await this.range(auth, period);
    const [visits, upcomingRows, services, dentists, stock] = await Promise.all(
      [
        this.visits(auth, range, timeZone),
        this.prisma.appointment.findMany({
          where: {
            organizationId,
            status: { in: OPEN_STATUSES },
            startsAt: {
              gt: now,
              lt: zonedTimeToUtc(
                addDays(today, UPCOMING_DAYS + 1),
                0,
                timeZone,
              ),
            },
          },
          select: { serviceId: true, price: true },
        }),
        this.prisma.service.findMany({
          where: { organizationId },
          select: { id: true, name: true, icon: true, price: true },
        }),
        this.prisma.dentist.findMany({
          where: { organizationId },
          select: { id: true, displayName: true, color: true },
        }),
        this.stockCosts(auth, instants(range.current, timeZone)),
      ],
    );

    // The price at booking time; visits booked before the treatment had one use today's.
    const prices = new Map(services.map((s) => [s.id, s.price]));
    const priceOf = (v: { serviceId: string; price: number | null }) =>
      v.price ?? prices.get(v.serviceId) ?? null;
    const sum = (rows: { serviceId: string; price: number | null }[]) => {
      const priced = rows.map(priceOf).filter((p) => p !== null);
      return {
        visits: priced.length,
        value: priced.reduce((total, p) => total + p, 0),
      };
    };

    const done = visits.filter((v) => v.status === 'COMPLETED');
    const current = done.filter((v) => within(v.date, range.current));
    const previous = done.filter((v) => within(v.date, range.previous));
    const total = sum(current);
    const before = sum(previous);

    const series = range.buckets.map((date) => ({
      date,
      value: 0,
      previous: 0,
    }));
    for (const v of current)
      series[bucketIndex(range.buckets, v.date)].value += priceOf(v) ?? 0;
    for (const v of previous)
      series[bucketIndex(range.previousBuckets, v.date)].previous +=
        priceOf(v) ?? 0;

    return {
      period,
      from: range.current.from,
      to: addDays(range.current.to, -1),
      hasPrices:
        services.some((s) => s.price !== null) ||
        visits.some((v) => v.price !== null),
      value: total.value,
      pricedVisits: total.visits,
      unpricedVisits: current.length - total.visits,
      averagePerVisit: average(total),
      previous:
        before.visits > 0
          ? { value: before.value, averagePerVisit: average(before) }
          : null,
      series,
      services: services
        .map((s) => {
          const own = current.filter((v) => v.serviceId === s.id);
          return { ...s, visits: own.length, value: sum(own).value };
        })
        .filter((s) => s.visits > 0)
        .sort((a, b) => b.value - a.value || b.visits - a.visits),
      dentists: dentists
        .map((d) => {
          const own = current.filter((v) => v.dentistId === d.id);
          return { ...d, visits: own.length, value: sum(own).value };
        })
        .filter((d) => d.visits > 0)
        .sort((a, b) => b.value - a.value),
      upcoming: sum(upcomingRows),
      missed: sum(
        visits.filter(
          (v) => v.status === 'NO_SHOW' && within(v.date, range.current),
        ),
      ),
      stock,
    };
  }

  /** Products used up (lost and expired ones too) and bought, at the price they had that day. */
  private async stockCosts(
    { organizationId, plan }: AuthUser,
    createdAt: { gte: Date; lt: Date },
  ): Promise<FinanceReportDto['stock']> {
    if (!plan.features.includes('STOCK')) return null;
    const cost = async (where: Prisma.StockMovementWhereInput) => {
      const { _sum } = await this.prisma.stockMovement.aggregate({
        where: { organizationId, createdAt, ...where },
        _sum: { cost: true },
      });
      return _sum.cost;
    };
    const [out, bought] = await Promise.all([
      cost({ quantity: { lt: 0 } }),
      cost({ kind: 'RECEIVED' }),
    ]);
    return out === null && bought === null
      ? null
      : { used: out ?? 0, bought: bought ?? 0 };
  }

  private async range(auth: AuthUser, period: ReportPeriod) {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: auth.organizationId },
      select: { timezone: true },
    });
    const today = zonedDate(new Date(), timezone);
    return { timeZone: timezone, today, range: reportRange(period, today) };
  }

  /** Every visit of the period and of the one before, cancelled ones included. */
  private async visits(
    auth: AuthUser,
    range: ReportRange,
    timeZone: string,
  ): Promise<Visit[]> {
    const rows = await this.prisma.appointment.findMany({
      where: {
        organizationId: auth.organizationId,
        startsAt: instants(
          { from: range.previous.from, to: range.current.to },
          timeZone,
        ),
      },
      select: visitSelect,
    });
    return rows.map((r) => ({ ...r, date: zonedDate(r.startsAt, timeZone) }));
  }
}

const within = (date: string, { from, to }: DateRange) =>
  date >= from && date < to;

const count = (rows: Visit[], status: AppointmentStatus) =>
  rows.filter((v) => v.status === status).length;

const ratio = (part: number, whole: number) =>
  whole > 0 ? part / whole : null;

const average = ({ value, visits }: { value: number; visits: number }) =>
  visits > 0 ? Math.round(value / visits) : null;

function instants({ from, to }: DateRange, timeZone: string) {
  return {
    gte: zonedTimeToUtc(from, 0, timeZone),
    lt: zonedTimeToUtc(to, 0, timeZone),
  };
}

/**
 * How much of the active dentists' working time is booked. Uses today's working
 * hours, and counts a dentist from the day they joined (or their first visit).
 */
function fillRate(
  dentists: WorkingDentist[],
  visits: Visit[],
  dates: DateRange,
  timeZone: string,
): number | null {
  let open = 0;
  let booked = 0;
  for (const dentist of dentists) {
    if (!dentist.active) continue;
    const own = visits.filter(
      (v) => v.dentistId === dentist.id && v.status !== 'CANCELLED',
    );
    for (const v of own)
      booked +=
        (v.endsAt.getTime() - v.startsAt.getTime()) / 60_000 + v.bufferMinutes;

    const joined = own.reduce(
      (first, v) => (v.date < first ? v.date : first),
      zonedDate(dentist.createdAt, timeZone),
    );
    const minutes = new Map<number, number>();
    for (const slot of dentist.availabilities)
      minutes.set(
        slot.weekday,
        (minutes.get(slot.weekday) ?? 0) + slot.endMinute - slot.startMinute,
      );
    for (
      let date = joined > dates.from ? joined : dates.from;
      date < dates.to;
      date = addDays(date, 1)
    )
      open += minutes.get(isoWeekday(date)) ?? 0;
  }
  return open > 0 ? Math.min(1, booked / open) : null;
}
