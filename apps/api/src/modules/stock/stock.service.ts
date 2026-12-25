import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import {
  zonedDate,
  type CreateStockItemValues,
  type CreateStockMovementValues,
  type StockCountInput,
  type StockItemDetailDto,
  type StockItemDto,
  type StockListQuery,
  type StockSummaryDto,
  type SupplierDto,
  type SupplierValues,
  type TreatmentSuppliesDto,
  type TreatmentSuppliesInput,
  type UpdateStockItemValues,
  type UpdateSupplierValues,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  addUnits,
  assertEnough,
  costOf,
  expiresSoon,
  isExpired,
  lockItems,
  lotOrder,
  sumUnits,
  takeUnits,
  toDay,
  usableUnits,
} from './stock-ledger';

const DAY_MS = 86_400_000;
/** The pace of use is measured over this many days. */
const PACE_DAYS = 30;
const HISTORY_LENGTH = 50;

const supplierSelect = {
  select: { id: true, name: true, phone: true, email: true },
} as const;

const itemInclude = {
  supplier: supplierSelect,
  lots: { where: { quantity: { gt: 0 } }, orderBy: lotOrder },
  orderLines: {
    where: { order: { status: 'ORDERED' } },
    select: { packs: true, packSize: true },
  },
} satisfies Prisma.StockItemInclude;

type ItemRow = Prisma.StockItemGetPayload<{ include: typeof itemInclude }>;

/** Money is for the owner only. */
const seesMoney = (auth: AuthUser) => auth.role === 'OWNER';

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- products ----------

  async list(auth: AuthUser, query: StockListQuery): Promise<StockItemDto[]> {
    return this.load(auth, {
      archivedAt: query.archived ? { not: null } : null,
      category: query.category,
      AND: (query.q?.split(/\s+/).filter(Boolean) ?? []).map((word) => ({
        OR: [
          { name: { contains: word, mode: 'insensitive' as const } },
          {
            supplier: {
              name: { contains: word, mode: 'insensitive' as const },
            },
          },
        ],
      })),
    });
  }

  async summary(auth: AuthUser): Promise<StockSummaryDto> {
    const items = await this.load(auth, { archivedAt: null });
    const priced = items.filter((i) => i.packPrice !== null);
    return {
      items: items.length,
      toOrder: items.filter((i) => i.toOrder > 0).length,
      out: items.filter((i) => i.level === 'OUT').length,
      expiring: items.filter((i) => i.expired > 0 || i.expiresSoonOn).length,
      value: priced.length
        ? priced.reduce((sum, i) => sum + (costOf(i, i.quantity) ?? 0), 0)
        : null,
    };
  }

  async get(auth: AuthUser, id: string): Promise<StockItemDetailDto> {
    const [item] = await this.load(auth, { id });
    if (!item) throw new NotFoundException('Product not found');
    const { organizationId } = auth;
    const [today, lots, movements, treatments] = await Promise.all([
      this.today(organizationId),
      this.prisma.stockLot.findMany({
        where: { organizationId, itemId: id, quantity: { gt: 0 } },
        orderBy: lotOrder,
      }),
      this.prisma.stockMovement.findMany({
        where: { organizationId, itemId: id },
        include: {
          lot: { select: { lotNumber: true } },
          createdBy: { select: { name: true } },
          appointment: {
            select: {
              patient: {
                select: { id: true, firstName: true, lastName: true },
              },
              service: { select: { name: true } },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: HISTORY_LENGTH,
      }),
      this.prisma.treatmentSupply.findMany({
        where: { organizationId, itemId: id, service: { active: true } },
        include: { service: { select: { id: true, name: true, icon: true } } },
        orderBy: { service: { name: 'asc' } },
      }),
    ]);
    return {
      ...item,
      lots: lots.map((lot) => ({
        id: lot.id,
        quantity: lot.quantity,
        expiresOn: lot.expiresOn ? toDay(lot.expiresOn) : null,
        lotNumber: lot.lotNumber,
        state: isExpired(lot, today)
          ? 'EXPIRED'
          : expiresSoon(lot, today)
            ? 'SOON'
            : 'OK',
      })),
      movements: movements.map((m) => ({
        id: m.id,
        kind: m.kind,
        quantity: m.quantity,
        note: m.note,
        lotNumber: m.lot?.lotNumber ?? null,
        by: m.createdBy?.name ?? null,
        createdAt: m.createdAt.toISOString(),
        visit: m.appointment
          ? {
              patientId: m.appointment.patient.id,
              patient: `${m.appointment.patient.firstName} ${m.appointment.patient.lastName}`,
              service: m.appointment.service.name,
            }
          : null,
      })),
      treatments: treatments.map((s) => ({
        ...s.service,
        quantity: s.quantity,
      })),
    };
  }

  /** Units that are already on the shelf enter as counted: they were not bought today. */
  async create(
    auth: AuthUser,
    inputs: CreateStockItemValues[],
  ): Promise<StockItemDto[]> {
    const { organizationId, userId } = auth;
    for (const { supplierId } of inputs) {
      await this.checkSupplier(auth, supplierId);
    }
    const ids = await this.prisma.$transaction(async (tx) => {
      const created: string[] = [];
      for (const { quantity, expiresOn, ...input } of inputs) {
        const item = await tx.stockItem.create({
          data: { ...this.withoutMoney(auth, input), organizationId },
          include: { lots: true },
        });
        if (quantity > 0) {
          await addUnits(
            tx,
            item,
            quantity,
            'COUNTED',
            { expiresOn },
            { userId },
          );
        }
        created.push(item.id);
      }
      return created;
    });
    return this.load(auth, { id: { in: ids } });
  }

  async update(
    auth: AuthUser,
    id: string,
    { archived, ...input }: UpdateStockItemValues,
  ): Promise<StockItemDto> {
    await this.checkSupplier(auth, input.supplierId);
    const { count } = await this.prisma.stockItem.updateMany({
      where: { id, organizationId: auth.organizationId },
      data: {
        ...this.withoutMoney(auth, input),
        ...(archived === undefined
          ? {}
          : { archivedAt: archived ? new Date() : null }),
      },
    });
    if (count === 0) throw new NotFoundException('Product not found');
    return (await this.load(auth, { id }))[0];
  }

  /** A delivery, a use or a loss entered by hand. */
  async move(
    auth: AuthUser,
    id: string,
    input: CreateStockMovementValues,
  ): Promise<StockItemDto> {
    const { organizationId, userId } = auth;
    const today = await this.today(organizationId);
    await this.prisma.$transaction(async (tx) => {
      const item = (await lockItems(tx, organizationId, [id])).get(id)!;
      if (input.kind === 'RECEIVED') {
        return addUnits(tx, item, input.quantity, 'RECEIVED', input, {
          userId,
        });
      }
      const lotId = input.kind === 'LOST' ? input.lotId : undefined;
      assertEnough(
        lotId
          ? sumUnits(item.lots.filter((lot) => lot.id === lotId))
          : usableUnits(item, today),
        input.quantity,
      );
      await takeUnits(
        tx,
        item,
        input.quantity,
        input.kind,
        { today, lotId },
        { userId, note: input.note },
      );
    });
    return (await this.load(auth, { id }))[0];
  }

  /** Sets the usable units to what was counted; expired ones are not counted. */
  async count(auth: AuthUser, { items }: StockCountInput): Promise<void> {
    const { organizationId, userId } = auth;
    const today = await this.today(organizationId);
    await this.prisma.$transaction(
      async (tx) => {
        const locked = await lockItems(
          tx,
          organizationId,
          items.map((i) => i.itemId),
        );
        for (const { itemId, quantity } of items) {
          const item = locked.get(itemId)!;
          const change = quantity - usableUnits(item, today);
          if (change > 0) {
            await addUnits(tx, item, change, 'COUNTED', {}, { userId });
          } else if (change < 0) {
            await takeUnits(
              tx,
              item,
              -change,
              'COUNTED',
              { today },
              { userId },
            );
          }
        }
      },
      { timeout: 30_000 },
    );
  }

  // ---------- suppliers ----------

  async suppliers(auth: AuthUser): Promise<SupplierDto[]> {
    return this.prisma.supplier.findMany({
      where: { organizationId: auth.organizationId, archivedAt: null },
      ...supplierSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async createSupplier(
    auth: AuthUser,
    input: SupplierValues,
  ): Promise<SupplierDto> {
    return this.prisma.supplier.create({
      data: { ...input, organizationId: auth.organizationId },
      ...supplierSelect,
    });
  }

  async updateSupplier(
    auth: AuthUser,
    id: string,
    { archived, ...input }: UpdateSupplierValues,
  ): Promise<SupplierDto> {
    const where = { id, organizationId: auth.organizationId };
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.supplier.updateMany({
        where,
        data: {
          ...input,
          ...(archived === undefined
            ? {}
            : { archivedAt: archived ? new Date() : null }),
        },
      });
      if (count === 0) throw new NotFoundException('Supplier not found');
      if (archived) {
        await tx.stockItem.updateMany({
          where: { organizationId: auth.organizationId, supplierId: id },
          data: { supplierId: null },
        });
      }
      return tx.supplier.findUniqueOrThrow({
        where: { id },
        ...supplierSelect,
      });
    });
  }

  // ---------- what each treatment uses ----------

  async treatments(auth: AuthUser): Promise<TreatmentSuppliesDto[]> {
    const services = await this.prisma.service.findMany({
      where: { organizationId: auth.organizationId, active: true },
      select: {
        id: true,
        name: true,
        icon: true,
        supplies: {
          where: { item: { archivedAt: null } },
          include: { item: true },
          orderBy: { item: { name: 'asc' } },
        },
      },
      orderBy: { name: 'asc' },
    });
    return services.map(({ supplies, ...service }) => {
      const costs = supplies.map((s) => costOf(s.item, s.quantity));
      return {
        ...service,
        items: supplies.map((s) => ({
          itemId: s.itemId,
          name: s.item.name,
          unit: s.item.unit,
          quantity: s.quantity,
        })),
        cost:
          seesMoney(auth) && costs.length > 0 && !costs.includes(null)
            ? costs.reduce<number>((sum, c) => sum + (c ?? 0), 0)
            : null,
      };
    });
  }

  /** Replaces the whole list of one treatment. */
  async setTreatment(
    auth: AuthUser,
    serviceId: string,
    { items }: TreatmentSuppliesInput,
  ): Promise<void> {
    const { organizationId } = auth;
    const [service, known] = await Promise.all([
      this.prisma.service.findFirst({
        where: { id: serviceId, organizationId },
      }),
      this.prisma.stockItem.count({
        where: { organizationId, id: { in: items.map((i) => i.itemId) } },
      }),
    ]);
    if (!service) throw new NotFoundException('Service not found');
    if (known < items.length) throw new NotFoundException('Product not found');
    await this.prisma.$transaction([
      this.prisma.treatmentSupply.deleteMany({
        where: { organizationId, serviceId },
      }),
      this.prisma.treatmentSupply.createMany({
        data: items.map((i) => ({ ...i, organizationId, serviceId })),
      }),
    ]);
  }

  // ---------- helpers, all scoped to the logged-in clinic ----------

  private async today(organizationId: string): Promise<string> {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { timezone: true },
    });
    return zonedDate(new Date(), timezone);
  }

  private async load(
    auth: AuthUser,
    where: Prisma.StockItemWhereInput,
  ): Promise<StockItemDto[]> {
    const { organizationId } = auth;
    const now = Date.now();
    const [today, rows, used] = await Promise.all([
      this.today(organizationId),
      this.prisma.stockItem.findMany({
        where: { ...where, organizationId },
        include: itemInclude,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.stockMovement.groupBy({
        by: ['itemId'],
        where: {
          organizationId,
          createdAt: { gte: new Date(now - PACE_DAYS * DAY_MS) },
          // Units missing at a count were used too; nobody wrote it down.
          OR: [{ kind: 'USED' }, { kind: 'COUNTED', quantity: { lt: 0 } }],
        },
        _sum: { quantity: true },
      }),
    ]);
    const usage = new Map(used.map((u) => [u.itemId, -(u._sum.quantity ?? 0)]));
    return rows.map((row) =>
      toItemDto(row, usage.get(row.id) ?? 0, today, now, seesMoney(auth)),
    );
  }

  private async checkSupplier(auth: AuthUser, id?: string | null) {
    if (!id) return;
    const supplier = await this.prisma.supplier.findFirst({
      where: { id, organizationId: auth.organizationId },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
  }

  private withoutMoney<T extends { packPrice?: number | null }>(
    auth: AuthUser,
    input: T,
  ): T {
    return seesMoney(auth) ? input : { ...input, packPrice: undefined };
  }
}

function toItemDto(
  row: ItemRow,
  used: number,
  today: string,
  now: number,
  money: boolean,
): StockItemDto {
  const quantity = usableUnits(row, today);
  const onOrder = row.orderLines.reduce((n, l) => n + l.packs * l.packSize, 0);
  // A product added last week has a week of use, not a month.
  const age = Math.ceil((now - row.createdAt.getTime()) / DAY_MS);
  const perDay = used / Math.min(PACE_DAYS, Math.max(7, age));
  const soon = row.lots.find((lot) => expiresSoon(lot, today));
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    packSize: row.packSize,
    packPrice: money ? row.packPrice : null,
    minQuantity: row.minQuantity,
    quantity,
    level: quantity === 0 ? 'OUT' : quantity <= row.minQuantity ? 'LOW' : 'OK',
    expired: sumUnits(row.lots.filter((lot) => isExpired(lot, today))),
    expiresSoonOn: soon?.expiresOn ? toDay(soon.expiresOn) : null,
    daysLeft: perDay > 0 ? Math.floor(quantity / perDay) : null,
    onOrder,
    toOrder: row.archivedAt ? 0 : boxesToOrder(row, quantity + onOrder, perDay),
    supplier: row.supplier,
    archived: row.archivedAt !== null,
  };
}

/** Enough boxes for a month above the alert level, and at least twice that level. */
export function boxesToOrder(
  item: { minQuantity: number; packSize: number },
  available: number,
  perDay: number,
): number {
  if (available > item.minQuantity) return 0;
  const target = Math.max(
    item.minQuantity * 2,
    item.minQuantity + Math.ceil(perDay * PACE_DAYS),
  );
  return Math.max(1, Math.ceil((target - available) / item.packSize));
}
