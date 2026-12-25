import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import type {
  CreateStockOrderValues,
  ReceiveStockOrderValues,
  StockOrderDto,
} from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { addUnits, lockItems } from './stock-ledger';

const CLOSED_SHOWN = 20;

const include = {
  supplier: { select: { id: true, name: true, phone: true, email: true } },
  createdBy: { select: { name: true } },
  lines: {
    include: { item: { select: { name: true, unit: true } } },
    orderBy: { item: { name: 'asc' } },
  },
} satisfies Prisma.StockOrderInclude;

type OrderRow = Prisma.StockOrderGetPayload<{ include: typeof include }>;

/** Orders to suppliers. The stock only changes when they are received. */
@Injectable()
export class StockOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /** The ones on their way, then the latest closed ones. */
  async list({ organizationId }: AuthUser): Promise<StockOrderDto[]> {
    const [open, closed] = await Promise.all([
      this.prisma.stockOrder.findMany({
        where: { organizationId, status: 'ORDERED' },
        include,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.stockOrder.findMany({
        where: { organizationId, status: { not: 'ORDERED' } },
        include,
        orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
        take: CLOSED_SHOWN,
      }),
    ]);
    return [...open, ...closed].map(toDto);
  }

  async create(
    auth: AuthUser,
    input: CreateStockOrderValues,
  ): Promise<StockOrderDto> {
    const { organizationId } = auth;
    const [items, supplier] = await Promise.all([
      this.prisma.stockItem.findMany({
        where: {
          organizationId,
          archivedAt: null,
          id: { in: input.lines.map((l) => l.itemId) },
        },
        select: { id: true, packSize: true },
      }),
      input.supplierId
        ? this.prisma.supplier.findFirst({
            where: { id: input.supplierId, organizationId },
          })
        : true,
    ]);
    if (!supplier) throw new NotFoundException('Supplier not found');
    const packSizes = new Map(items.map((i) => [i.id, i.packSize]));
    const row = await this.prisma.stockOrder.create({
      data: {
        organizationId,
        supplierId: input.supplierId ?? null,
        createdById: auth.userId,
        lines: {
          create: input.lines.map(({ itemId, packs }) => {
            const packSize = packSizes.get(itemId);
            if (!packSize) throw new NotFoundException('Product not found');
            return { organizationId, itemId, packs, packSize };
          }),
        },
      },
      include,
    });
    return toDto(row);
  }

  /** What came enters the stock; what did not come has to be ordered again. */
  async receive(
    auth: AuthUser,
    id: string,
    input: ReceiveStockOrderValues,
  ): Promise<StockOrderDto> {
    const { organizationId, userId } = auth;
    const order = await this.find(auth, id);
    const came = new Map(input.lines.map((l) => [l.lineId, l]));
    if (input.lines.some((l) => !order.lines.some((o) => o.id === l.lineId))) {
      throw new BadRequestException('Unknown line');
    }
    if (!input.lines.some((l) => l.packs > 0)) {
      throw new BadRequestException('Nothing was received');
    }
    return this.prisma.$transaction(async (tx) => {
      await close(tx, auth, id, 'RECEIVED');
      const items = await lockItems(
        tx,
        organizationId,
        order.lines.map((l) => l.itemId),
      );
      for (const line of order.lines) {
        const { packs = 0, ...lot } = came.get(line.id) ?? {};
        await tx.stockOrderLine.update({
          where: { id: line.id },
          data: { receivedPacks: packs },
        });
        if (packs > 0) {
          await addUnits(
            tx,
            items.get(line.itemId)!,
            packs * line.packSize,
            'RECEIVED',
            lot,
            { userId, orderId: id },
          );
        }
      }
      return toDto(
        await tx.stockOrder.findUniqueOrThrow({ where: { id }, include }),
      );
    });
  }

  async cancel(auth: AuthUser, id: string): Promise<StockOrderDto> {
    await this.find(auth, id);
    await close(this.prisma, auth, id, 'CANCELLED');
    return toDto(await this.find(auth, id));
  }

  private async find(auth: AuthUser, id: string): Promise<OrderRow> {
    const row = await this.prisma.stockOrder.findFirst({
      where: { id, organizationId: auth.organizationId },
      include,
    });
    if (!row) throw new NotFoundException('Order not found');
    return row;
  }
}

/** Conditional update: an order can't be received twice, even by two people at once. */
async function close(
  tx: Prisma.TransactionClient,
  { organizationId }: AuthUser,
  id: string,
  status: 'RECEIVED' | 'CANCELLED',
): Promise<void> {
  const { count } = await tx.stockOrder.updateMany({
    where: { id, organizationId, status: 'ORDERED' },
    data: { status, closedAt: new Date() },
  });
  if (count === 0) {
    throw new ConflictException('This order was already received or cancelled');
  }
}

function toDto(row: OrderRow): StockOrderDto {
  return {
    id: row.id,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null,
    createdBy: row.createdBy?.name ?? null,
    supplier: row.supplier,
    lines: row.lines.map((l) => ({
      id: l.id,
      itemId: l.itemId,
      name: l.item.name,
      unit: l.item.unit,
      packs: l.packs,
      packSize: l.packSize,
      receivedPacks: l.receivedPacks,
    })),
  };
}
