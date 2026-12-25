"use server";

import { revalidatePath } from "next/cache";
import {
  createStockItemSchema,
  createStockItemsSchema,
  createStockMovementSchema,
  createStockOrderSchema,
  receiveStockOrderSchema,
  stockCountSchema,
  supplierSchema,
  treatmentSuppliesSchema,
  updateStockItemSchema,
  updateSupplierSchema,
} from "@dentalflow/validation";
import { z } from "zod";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type StockResult = { ok?: boolean; error?: string };

/** Checks the input, sends it, and refreshes every page that shows the stock. */
async function change(
  method: "POST" | "PATCH" | "PUT",
  path: string,
  schema: z.ZodType,
  input: unknown = {},
): Promise<StockResult> {
  const { token } = await requireSession();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/stock/${path}`, { method, token, body: parsed.data });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (error instanceof ApiError) {
      const body = error.body as { code?: string; available?: number } | undefined;
      if (body?.code === "NOT_ENOUGH") return { error: t.stock.notEnough(body.available ?? 0) };
      if (error.status === 409) return { error: t.stock.alreadyClosed };
      if (error.status === 404) return { error: t.stock.gone };
    }
    console.error(error);
    return { error: t.errors.generic };
  }
  revalidatePath("/stock", "layout");
  revalidatePath("/overview");
  revalidatePath("/finances");
  return { ok: true };
}

const at = (path: string, id: string, rest = "") => `${path}/${encodeURIComponent(id)}${rest}`;

export async function saveItemAction(id: string | null, input: unknown): Promise<StockResult> {
  return id
    ? change("PATCH", at("items", id), updateStockItemSchema, input)
    : change("POST", "items", createStockItemSchema, input);
}

export async function createItemsAction(input: unknown): Promise<StockResult> {
  return change("POST", "items/batch", createStockItemsSchema, input);
}

export async function moveStockAction(id: string, input: unknown): Promise<StockResult> {
  return change("POST", at("items", id, "/movements"), createStockMovementSchema, input);
}

export async function countStockAction(input: unknown): Promise<StockResult> {
  return change("POST", "count", stockCountSchema, input);
}

export async function saveSupplierAction(id: string | null, input: unknown): Promise<StockResult> {
  return id
    ? change("PATCH", at("suppliers", id), updateSupplierSchema, input)
    : change("POST", "suppliers", supplierSchema, input);
}

export async function createOrderAction(input: unknown): Promise<StockResult> {
  return change("POST", "orders", createStockOrderSchema, input);
}

export async function receiveOrderAction(id: string, input: unknown): Promise<StockResult> {
  return change("POST", at("orders", id, "/receive"), receiveStockOrderSchema, input);
}

export async function cancelOrderAction(id: string): Promise<StockResult> {
  return change("POST", at("orders", id, "/cancel"), z.object({}));
}

export async function setTreatmentAction(serviceId: string, input: unknown): Promise<StockResult> {
  return change("PUT", at("treatments", serviceId), treatmentSuppliesSchema, input);
}
