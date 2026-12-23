"use server";

import { revalidatePath } from "next/cache";
import { choosePlanSchema } from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export async function choosePlanAction(planId: string): Promise<{ error?: string }> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = choosePlanSchema.safeParse({ planId });
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch("/subscription/plan", { method: "POST", token, body: parsed.data });
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return { error: t.plans.tooManyDentists };
    console.error(error);
    return { error: t.errors.generic };
  }
  // The plan decides what every page shows.
  revalidatePath("/", "layout");
  return {};
}
