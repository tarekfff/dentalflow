"use server";

import { revalidatePath } from "next/cache";
import {
  createDentistSchema,
  updateDentistSchema,
  weeklyAvailabilitySchema,
} from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type ActionResult = { ok?: boolean; error?: string };

function failure(error: unknown): ActionResult {
  if (error instanceof ApiError && error.status === 409) {
    return { error: t.setup.dentists.memberTaken };
  }
  console.error(error);
  return { error: t.errors.generic };
}

export async function saveDentistAction(
  id: string | null,
  input: unknown,
): Promise<ActionResult> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = (id ? updateDentistSchema : createDentistSchema).safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(id ? `/dentists/${encodeURIComponent(id)}` : "/dentists", {
      method: id ? "PATCH" : "POST",
      token,
      body: parsed.data,
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/settings/dentists");
  return { ok: true };
}

export async function setDentistActiveAction(id: string, active: boolean): Promise<void> {
  const { token } = await requireSession(["OWNER"]);
  await apiFetch(`/dentists/${encodeURIComponent(id)}`, {
    method: "PATCH",
    token,
    body: { active },
  });
  revalidatePath("/settings/dentists");
}

export async function saveAvailabilityAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = weeklyAvailabilitySchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/dentists/${encodeURIComponent(id)}/availability`, {
      method: "PUT",
      token,
      body: parsed.data,
    });
  } catch (error) {
    return failure(error);
  }
  revalidatePath(`/settings/dentists/${id}`);
  return { ok: true };
}
