"use server";

import { revalidatePath } from "next/cache";
import { updateOfferSchema, updatePlanSchema, updateSubscriptionSchema } from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { t } from "@/i18n/fr";

export type AdminResult = { ok?: boolean; error?: string };

async function put(path: string, body: unknown): Promise<AdminResult> {
  const { token } = await requireAdmin();
  try {
    await apiFetch(path, { method: "PUT", token, body });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { error: t.admin.dialog.unknown };
    console.error(error);
    return { error: t.errors.generic };
  }
  // Prices and plans show on the home page and in every clinic.
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveSubscriptionAction(clinicId: string, input: unknown): Promise<AdminResult> {
  const parsed = updateSubscriptionSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return put(`/admin/clinics/${encodeURIComponent(clinicId)}/subscription`, parsed.data);
}

export async function savePlanAction(planId: string, input: unknown): Promise<AdminResult> {
  const parsed = updatePlanSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return put(`/admin/plans/${encodeURIComponent(planId)}`, parsed.data);
}

export async function saveOfferAction(input: unknown): Promise<AdminResult> {
  const parsed = updateOfferSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return put("/admin/settings", parsed.data);
}
