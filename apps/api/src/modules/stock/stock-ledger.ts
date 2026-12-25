import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma, StockItem, StockLot } from '@dentalflow/database';
import { addDays, EXPIRY_WARNING_DAYS } from '@dentalflow/validation';

/*
 * The only code that changes a quantity. Every change locks its products first
 * and writes a movement, so the lots and the history always agree.
 */

type Tx = Prisma.TransactionClient;
export type ItemWithLots = StockItem & { lots: StockLot[] };

/** Who and what a movement is written for. */
export interface MovementMeta {
  userId?: string | null;
  note?: string | null;
  appointmentId?: string;
  orderId?: string;
}

/** A calendar date ("YYYY-MM-DD") as stored in a DATE column, and back. */
export const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);
export const toDay = (value: Date) => value.toISOString().slice(0, 10);

export const isExpired = (lot: Pick<StockLot, 'expiresOn'>, today: string) =>
  lot.expiresOn !== null && toDay(lot.expiresOn) < today;

export const expiresSoon = (lot: Pick<StockLot, 'expiresOn'>, today: string) =>
  lot.expiresOn !== null &&
  !isExpired(lot, today) &&
  toDay(lot.expiresOn) <= addDays(today, EXPIRY_WARNING_DAYS);

export const sumUnits = (lots: Pick<StockLot, 'quantity'>[]) =>
  lots.reduce((total, lot) => total + lot.quantity, 0);

/** Units that can be used today. */
export const usableUnits = (item: ItemWithLots, today: string) =>
  sumUnits(item.lots.filter((lot) => !isExpired(lot, today)));

export const costOf = (
  item: Pick<StockItem, 'packPrice' | 'packSize'>,
  units: number,
): number | null =>
  item.packPrice === null
    ? null
    : Math.round((units * item.packPrice) / item.packSize);

export const lotOrder = [
  { expiresOn: { sort: 'asc', nulls: 'last' } },
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.StockLotOrderByWithRelationInput[];

/**
 * Locks products until the end of the transaction, always in the same order, then
 * reads their lots. Another clinic's product is "not found".
 */
export async function lockItems(
  tx: Tx,
  organizationId: string,
  itemIds: string[],
): Promise<Map<string, ItemWithLots>> {
  const ids = [...new Set(itemIds)];
  await tx.$queryRaw`
    SELECT "id" FROM "StockItem"
    WHERE "organizationId" = ${organizationId}::uuid AND "id" = ANY(${ids}::uuid[])
    ORDER BY "id" FOR UPDATE`;
  const items = await tx.stockItem.findMany({
    where: { organizationId, id: { in: ids } },
    include: { lots: { where: { quantity: { gt: 0 } }, orderBy: lotOrder } },
  });
  if (items.length < ids.length)
    throw new NotFoundException('Product not found');
  return new Map(items.map((item) => [item.id, item]));
}

/** Puts units in, with the ones of the same date and lot number when there are some. */
export async function addUnits(
  tx: Tx,
  item: ItemWithLots,
  units: number,
  kind: 'RECEIVED' | 'COUNTED',
  lot: { expiresOn?: string | null; lotNumber?: string | null },
  meta: MovementMeta,
): Promise<void> {
  const same = {
    itemId: item.id,
    expiresOn: lot.expiresOn ? toDate(lot.expiresOn) : null,
    lotNumber: lot.lotNumber ?? null,
  };
  const existing = await tx.stockLot.findFirst({ where: same });
  const { id: lotId } = existing
    ? await tx.stockLot.update({
        where: { id: existing.id },
        data: { quantity: { increment: units } },
      })
    : await tx.stockLot.create({
        data: { ...same, organizationId: item.organizationId, quantity: units },
      });
  await record(tx, item, { lotId, kind, quantity: units }, meta);
}

/**
 * Takes units out, the ones that expire first before the others. Expired units stay
 * where they are unless their lot is named. Takes what is there when there is less
 * than asked, and returns how many units that was.
 */
export async function takeUnits(
  tx: Tx,
  item: ItemWithLots,
  wanted: number,
  kind: 'USED' | 'LOST' | 'COUNTED',
  { today, lotId }: { today: string; lotId?: string },
  meta: MovementMeta,
): Promise<number> {
  const lots = item.lots.filter((lot) =>
    lotId ? lot.id === lotId : !isExpired(lot, today),
  );
  let left = wanted;
  for (const lot of lots) {
    if (left === 0) break;
    const units = Math.min(left, lot.quantity);
    await tx.stockLot.update({
      where: { id: lot.id },
      data: { quantity: { decrement: units } },
    });
    await record(tx, item, { lotId: lot.id, kind, quantity: -units }, meta);
    left -= units;
  }
  return wanted - left;
}

/** For someone who types a number: more than there is must be a mistake. */
export function assertEnough(available: number, wanted: number): void {
  if (wanted > available) {
    throw new ConflictException({
      statusCode: 409,
      code: 'NOT_ENOUGH',
      available,
      message: `Only ${available} left`,
    });
  }
}

async function record(
  tx: Tx,
  item: ItemWithLots,
  change: {
    lotId: string;
    kind: 'RECEIVED' | 'USED' | 'LOST' | 'COUNTED';
    quantity: number;
  },
  meta: MovementMeta,
): Promise<void> {
  await tx.stockMovement.create({
    data: {
      ...change,
      organizationId: item.organizationId,
      itemId: item.id,
      cost: costOf(item, Math.abs(change.quantity)),
      note: meta.note ?? null,
      appointmentId: meta.appointmentId ?? null,
      orderId: meta.orderId ?? null,
      createdById: meta.userId ?? null,
    },
  });
}
