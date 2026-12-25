import { z } from 'zod';
import { phoneSchema } from './patients';

export const STOCK_CATEGORIES = [
  'PROTECTION',
  'HYGIENE',
  'ANESTHESIA',
  'RESTORATION',
  'ENDODONTICS',
  'PROSTHETICS',
  'SURGERY',
  'ORTHODONTICS',
  'INSTRUMENTS',
  'OTHER',
] as const;
export const stockCategorySchema = z.enum(STOCK_CATEGORIES);
export type StockCategory = z.infer<typeof stockCategorySchema>;

/** Lots that expire within this many days are pointed out. */
export const EXPIRY_WARNING_DAYS = 60;

export const MAX_UNITS = 1_000_000;

const units = z.coerce.number().int().min(0).max(MAX_UNITS);
const someUnits = z.coerce.number().int().min(1).max(MAX_UNITS);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();
const optionalDate = z
  .union([z.iso.date(), z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();
const optionalId = z
  .union([z.uuid(), z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullish();
/** Whole dinars. An empty field means no price. */
const optionalPrice = z
  .union([z.literal('').transform(() => null), z.coerce.number().int().min(0).max(10_000_000)])
  .nullish();

// ---------- Suppliers ----------

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.union([z.literal('').transform(() => null), phoneSchema]).nullish(),
  email: z
    .union([z.literal('').transform(() => null), z.string().trim().toLowerCase().max(254).pipe(z.email())])
    .nullish(),
});
export type SupplierInput = z.input<typeof supplierSchema>;
export type SupplierValues = z.output<typeof supplierSchema>;
export const updateSupplierSchema = supplierSchema.partial().extend({ archived: z.boolean().optional() });
export type UpdateSupplierValues = z.output<typeof updateSupplierSchema>;

export interface SupplierDto {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

// ---------- Products ----------

const itemFields = {
  name: z.string().trim().min(1).max(120),
  category: stockCategorySchema,
  /** What is counted, in the singular: "paire", "carpule". */
  unit: z.string().trim().min(1).max(30),
  /** Units in the box the clinic buys. */
  packSize: z.coerce.number().int().min(1).max(100_000),
  /** Price of one box. Ignored unless the owner sends it. */
  packPrice: optionalPrice,
  /** Time to order at this many units or fewer. */
  minQuantity: units,
  supplierId: optionalId,
};

export const createStockItemSchema = z.object({
  ...itemFields,
  packSize: itemFields.packSize.default(1),
  minQuantity: itemFields.minQuantity.default(0),
  /** Units there today. */
  quantity: units.default(0),
  expiresOn: optionalDate,
});
export type CreateStockItemInput = z.input<typeof createStockItemSchema>;
export type CreateStockItemValues = z.output<typeof createStockItemSchema>;

export const updateStockItemSchema = z.object(itemFields).partial().extend({ archived: z.boolean().optional() });
export type UpdateStockItemValues = z.output<typeof updateStockItemSchema>;

/** Several products at once, from the ready-made list. */
export const createStockItemsSchema = z.object({ items: z.array(createStockItemSchema).min(1).max(100) });
export type CreateStockItemsValues = z.output<typeof createStockItemsSchema>;

/** OUT: nothing usable left. LOW: at the alert level or under it. */
export type StockLevel = 'OUT' | 'LOW' | 'OK';

export interface StockItemDto {
  id: string;
  name: string;
  category: StockCategory;
  unit: string;
  packSize: number;
  /** Null when not given, and for everyone but the owner. */
  packPrice: number | null;
  minQuantity: number;
  /** Units that can be used today; expired ones are not counted. */
  quantity: number;
  level: StockLevel;
  /** Units past their date, still to throw away. */
  expired: number;
  /** The next date among the lots that expire soon. */
  expiresSoonOn: string | null;
  /** How long the stock lasts at the pace of the last 30 days. Null when nothing was used. */
  daysLeft: number | null;
  /** Units on their way. */
  onOrder: number;
  /** Boxes to order now. 0: there is enough, or it is on its way. */
  toOrder: number;
  supplier: SupplierDto | null;
  archived: boolean;
}

export const stockListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: stockCategorySchema.optional(),
  archived: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type StockListQuery = z.output<typeof stockListQuerySchema>;

export interface StockSummaryDto {
  items: number;
  toOrder: number;
  out: number;
  /** Products with a lot that is expired, or will be soon. */
  expiring: number;
  /** What the usable stock cost, for the owner. Null without prices. */
  value: number | null;
}

export const stockMovementKindSchema = z.enum(['RECEIVED', 'USED', 'LOST', 'COUNTED']);
export type StockMovementKind = z.infer<typeof stockMovementKindSchema>;

export const createStockMovementSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('RECEIVED'),
    quantity: someUnits,
    expiresOn: optionalDate,
    lotNumber: optionalText(60),
  }),
  z.object({ kind: z.literal('USED'), quantity: someUnits, note: optionalText(200) }),
  z.object({
    kind: z.literal('LOST'),
    quantity: someUnits,
    /** The lot to throw away; without it, the one that expires first. */
    lotId: z.uuid().optional(),
    note: optionalText(200),
  }),
]);
export type CreateStockMovementInput = z.input<typeof createStockMovementSchema>;
export type CreateStockMovementValues = z.output<typeof createStockMovementSchema>;

/** Sets what was counted on the shelf. */
export const stockCountSchema = z.object({
  items: z
    .array(z.object({ itemId: z.uuid(), quantity: units }))
    .min(1)
    .max(1000)
    .refine((items) => new Set(items.map((i) => i.itemId)).size === items.length, {
      message: 'Each product once',
    }),
});
export type StockCountInput = z.infer<typeof stockCountSchema>;

export interface StockLotDto {
  id: string;
  quantity: number;
  expiresOn: string | null;
  lotNumber: string | null;
  state: 'EXPIRED' | 'SOON' | 'OK';
}

export interface StockMovementDto {
  id: string;
  kind: StockMovementKind;
  /** Units: positive in, negative out. */
  quantity: number;
  note: string | null;
  lotNumber: string | null;
  by: string | null;
  createdAt: string;
  /** The visit that used it. */
  visit: { patientId: string; patient: string; service: string } | null;
}

export interface StockItemDetailDto extends StockItemDto {
  /** The ones that are not empty, first to expire first. */
  lots: StockLotDto[];
  /** Newest first. */
  movements: StockMovementDto[];
  treatments: { id: string; name: string; icon: string | null; quantity: number }[];
}

// ---------- Orders ----------

export const createStockOrderSchema = z.object({
  supplierId: optionalId,
  lines: z
    .array(z.object({ itemId: z.uuid(), packs: z.coerce.number().int().min(1).max(10_000) }))
    .min(1)
    .max(200)
    .refine((lines) => new Set(lines.map((l) => l.itemId)).size === lines.length, {
      message: 'Each product once',
    }),
});
export type CreateStockOrderValues = z.output<typeof createStockOrderSchema>;

export const receiveStockOrderSchema = z.object({
  lines: z
    .array(
      z.object({
        lineId: z.uuid(),
        /** Boxes that really came. */
        packs: z.coerce.number().int().min(0).max(10_000),
        expiresOn: optionalDate,
        lotNumber: optionalText(60),
      }),
    )
    .min(1)
    .max(200),
});
export type ReceiveStockOrderInput = z.input<typeof receiveStockOrderSchema>;
export type ReceiveStockOrderValues = z.output<typeof receiveStockOrderSchema>;

export type StockOrderStatus = 'ORDERED' | 'RECEIVED' | 'CANCELLED';

export interface StockOrderDto {
  id: string;
  status: StockOrderStatus;
  createdAt: string;
  closedAt: string | null;
  createdBy: string | null;
  supplier: SupplierDto | null;
  lines: {
    id: string;
    itemId: string;
    name: string;
    unit: string;
    packs: number;
    packSize: number;
    receivedPacks: number | null;
  }[];
}

// ---------- What each treatment uses ----------

export const treatmentSuppliesSchema = z.object({
  items: z
    .array(z.object({ itemId: z.uuid(), quantity: someUnits }))
    .max(50)
    .refine((items) => new Set(items.map((i) => i.itemId)).size === items.length, {
      message: 'Each product once',
    }),
});
export type TreatmentSuppliesInput = z.infer<typeof treatmentSuppliesSchema>;

export interface TreatmentSuppliesDto {
  id: string;
  name: string;
  icon: string | null;
  items: { itemId: string; name: string; unit: string; quantity: number }[];
  /** What the products of one visit cost, for the owner. Null when one has no price. */
  cost: number | null;
}
