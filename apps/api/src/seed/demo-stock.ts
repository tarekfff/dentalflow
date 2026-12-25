import type { PrismaClient, StockCategory } from '@dentalflow/database';
import { addDays } from '@dentalflow/validation';

const DAY_MS = 86_400_000;
/** The stock was set up this long ago. */
const HISTORY_DAYS = 90;

const SUPPLIERS = [
  { name: 'Dentaire du Centre (démo)', phone: '+213550000011' },
  { name: 'Médical Service Oran (démo)', phone: '+213550000012' },
];

interface Product {
  name: string;
  category: StockCategory;
  unit: string;
  packSize: number;
  packPrice: number;
  minQuantity: number;
  /** Units left today. */
  left: number;
  /** Days until they expire. */
  expires?: number;
  /** Units already past their date. */
  expired?: number;
  supplier: number;
  /** Units one visit uses, by treatment. "*" is every treatment. */
  uses?: Record<string, number>;
  /** Boxes on their way. */
  ordered?: number;
}

const PRODUCTS: Product[] = [
  {
    name: 'Gants nitrile M',
    category: 'PROTECTION',
    unit: 'paire',
    packSize: 50,
    packPrice: 900,
    minQuantity: 100,
    left: 64,
    supplier: 0,
    uses: { '*': 1 },
  },
  {
    name: 'Masques chirurgicaux',
    category: 'PROTECTION',
    unit: 'masque',
    packSize: 50,
    packPrice: 400,
    minQuantity: 100,
    left: 420,
    supplier: 0,
    uses: { '*': 1 },
  },
  {
    name: 'Gobelets jetables',
    category: 'HYGIENE',
    unit: 'gobelet',
    packSize: 100,
    packPrice: 350,
    minQuantity: 200,
    left: 640,
    supplier: 0,
    uses: { '*': 1 },
  },
  {
    name: 'Bavoirs patients',
    category: 'HYGIENE',
    unit: 'bavoir',
    packSize: 100,
    packPrice: 800,
    minQuantity: 150,
    left: 390,
    supplier: 0,
    uses: { '*': 1 },
  },
  {
    name: "Canules d'aspiration",
    category: 'HYGIENE',
    unit: 'canule',
    packSize: 100,
    packPrice: 600,
    minQuantity: 100,
    left: 45,
    supplier: 0,
    uses: { Détartrage: 1, Plombage: 1, Extraction: 1 },
  },
  {
    name: 'Désinfectant de surfaces',
    category: 'HYGIENE',
    unit: 'bidon',
    packSize: 1,
    packPrice: 2200,
    minQuantity: 2,
    left: 4,
    expires: 500,
    supplier: 0,
  },
  {
    name: 'Anesthésique articaïne 4 %',
    category: 'ANESTHESIA',
    unit: 'carpule',
    packSize: 50,
    packPrice: 4500,
    minQuantity: 50,
    left: 112,
    expires: 38,
    supplier: 1,
    uses: { Plombage: 1, Extraction: 2 },
  },
  {
    name: 'Aiguilles dentaires 30G',
    category: 'ANESTHESIA',
    unit: 'aiguille',
    packSize: 100,
    packPrice: 1200,
    minQuantity: 50,
    left: 230,
    expires: 620,
    supplier: 1,
    uses: { Plombage: 1, Extraction: 1 },
  },
  {
    name: 'Composite A2',
    category: 'RESTORATION',
    unit: 'seringue',
    packSize: 1,
    packPrice: 3800,
    minQuantity: 3,
    left: 2,
    expires: 210,
    supplier: 1,
    ordered: 5,
  },
  {
    name: 'Adhésif universel',
    category: 'RESTORATION',
    unit: 'flacon',
    packSize: 1,
    packPrice: 7500,
    minQuantity: 1,
    left: 3,
    expires: 160,
    supplier: 1,
  },
  {
    name: 'Compresses stériles',
    category: 'SURGERY',
    unit: 'compresse',
    packSize: 100,
    packPrice: 500,
    minQuantity: 100,
    left: 0,
    supplier: 0,
    uses: { Extraction: 4 },
  },
  {
    name: 'Fil de suture 4/0',
    category: 'SURGERY',
    unit: 'sachet',
    packSize: 12,
    packPrice: 3200,
    minQuantity: 6,
    left: 19,
    expires: 300,
    expired: 4,
    supplier: 1,
    uses: { Extraction: 1 },
  },
  {
    name: 'Gel de blanchiment',
    category: 'OTHER',
    unit: 'kit',
    packSize: 1,
    packPrice: 6500,
    minQuantity: 5,
    left: 14,
    expires: 240,
    supplier: 1,
    uses: { Blanchiment: 1 },
  },
];

/** Products, suppliers, what each treatment uses, and three months of deliveries and use. */
export async function seedStock(
  prisma: PrismaClient,
  ctx: {
    organizationId: string;
    userId: string;
    services: { id: string; name: string }[];
    today: string;
    now: Date;
  },
): Promise<number> {
  const { organizationId, userId, services, today, now } = ctx;
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const dateIn = (days: number) =>
    new Date(`${addDays(today, days)}T00:00:00Z`);

  const suppliers = [];
  for (const data of SUPPLIERS) {
    suppliers.push(
      await prisma.supplier.create({ data: { ...data, organizationId } }),
    );
  }
  const visits = await prisma.appointment.findMany({
    where: {
      organizationId,
      status: 'COMPLETED',
      startsAt: { gte: daysAgo(HISTORY_DAYS) },
    },
    select: { id: true, serviceId: true, endsAt: true },
  });

  for (const product of PRODUCTS) {
    const { left, expires, expired, supplier, uses, ordered, ...fields } =
      product;
    const item = await prisma.stockItem.create({
      data: {
        ...fields,
        organizationId,
        supplierId: suppliers[supplier].id,
        createdAt: daysAgo(HISTORY_DAYS + 1),
      },
    });
    const perVisit = new Map(
      services.flatMap((s) => {
        const quantity = uses?.[s.name] ?? uses?.['*'];
        return quantity ? [[s.id, quantity] as const] : [];
      }),
    );
    await prisma.treatmentSupply.createMany({
      data: [...perVisit].map(([serviceId, quantity]) => ({
        organizationId,
        serviceId,
        itemId: item.id,
        quantity,
      })),
    });

    const lot = await prisma.stockLot.create({
      data: {
        organizationId,
        itemId: item.id,
        quantity: left,
        expiresOn: expires ? dateIn(expires) : null,
        lotNumber: expires ? `L${1000 + expires}` : null,
      },
    });
    const movement = {
      organizationId,
      itemId: item.id,
      lotId: lot.id,
      createdById: userId,
    };
    const cost = (units: number) =>
      Math.round((units * item.packPrice!) / item.packSize);
    const used = visits.flatMap((v) => {
      const units = perVisit.get(v.serviceId);
      return units
        ? [
            {
              ...movement,
              kind: 'USED' as const,
              quantity: -units,
              cost: cost(units),
              appointmentId: v.id,
              createdAt: v.endsAt,
            },
          ]
        : [];
    });
    // Three deliveries brought what was used since and what is left.
    const total = left + used.reduce((sum, m) => sum - m.quantity, 0);
    const third = Math.floor(total / 3);
    const deliveries = [
      { days: HISTORY_DAYS, units: total - 2 * third },
      { days: 52, units: third },
      { days: 18, units: third },
    ].filter((d) => d.units > 0);
    await prisma.stockMovement.createMany({
      data: [
        ...deliveries.map(({ days, units }) => ({
          ...movement,
          kind: 'RECEIVED' as const,
          quantity: units,
          cost: cost(units),
          createdAt: daysAgo(days),
        })),
        ...used,
      ],
    });
    if (expired) {
      const old = await prisma.stockLot.create({
        data: {
          organizationId,
          itemId: item.id,
          quantity: expired,
          expiresOn: dateIn(-9),
          lotNumber: 'L0870',
        },
      });
      await prisma.stockMovement.create({
        data: {
          ...movement,
          lotId: old.id,
          kind: 'RECEIVED',
          quantity: expired,
          cost: cost(expired),
          createdAt: daysAgo(HISTORY_DAYS),
        },
      });
    }
    if (ordered) {
      await prisma.stockOrder.create({
        data: {
          organizationId,
          supplierId: suppliers[supplier].id,
          createdById: userId,
          createdAt: daysAgo(2),
          lines: {
            create: {
              organizationId,
              itemId: item.id,
              packs: ordered,
              packSize: item.packSize,
            },
          },
        },
      });
    }
  }
  return PRODUCTS.length;
}
