"use server";

import { revalidatePath } from "next/cache";
import { createServiceSchema, updateServiceSchema } from "@dentalflow/validation";
import { apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type ActionResult = { ok?: boolean; error?: string };

export async function saveServiceAction(id: string | null, input: unknown): Promise<ActionResult> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = (id ? updateServiceSchema : createServiceSchema).safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(id ? `/services/${encodeURIComponent(id)}` : "/services", {
      method: id ? "PATCH" : "POST",
      token,
      body: parsed.data,
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    console.error(error);
    return { error: t.errors.generic };
  }
  // Names and icons of treatments show on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setServiceActiveAction(id: string, active: boolean): Promise<{ error?: string }> {
  const { token } = await requireSession(["OWNER"]);
  try {
    await apiFetch(`/services/${encodeURIComponent(id)}`, { method: "PATCH", token, body: { active } });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    throw error;
  }
  // Names and icons of treatments show on every page.
  revalidatePath("/", "layout");
  return {};
}
