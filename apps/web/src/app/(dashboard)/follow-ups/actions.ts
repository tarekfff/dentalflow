"use server";

import { revalidatePath } from "next/cache";
import { createFollowUpSchema, followUpActionSchema, type FollowUpDto } from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type FollowUpResult = { ok?: boolean; error?: string };

function refresh() {
  revalidatePath("/follow-ups");
  revalidatePath("/overview");
  revalidatePath("/patients/[id]", "page");
}

export async function createFollowUpAction(input: unknown): Promise<FollowUpResult> {
  const { token } = await requireSession();
  const parsed = createFollowUpSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch<FollowUpDto>("/follow-ups", { method: "POST", token, body: parsed.data });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    console.error(error);
    return { error: t.errors.generic };
  }
  refresh();
  return { ok: true };
}

export async function followUpAction(id: string, input: unknown): Promise<FollowUpResult> {
  const { token } = await requireSession();
  const parsed = followUpActionSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch<FollowUpDto>(`/follow-ups/${encodeURIComponent(id)}/status`, {
      method: "POST",
      token,
      body: parsed.data,
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (error instanceof ApiError && error.status === 409) return { error: t.followUps.alreadyClosed };
    console.error(error);
    return { error: t.errors.generic };
  }
  refresh();
  return { ok: true };
}
