"use server";

import { revalidatePath } from "next/cache";
import {
  createDentistSchema,
  updateDentistSchema,
  weeklyAvailabilitySchema,
  type SavedDentistDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type ActionResult = { ok?: boolean; error?: string };
/** `link` opens the dentist's account; it is shown this one time. */
export type SaveDentistResult = ActionResult & { link?: string };

function failure(error: unknown): ActionResult {
  const plan = planError(error);
  if (plan) return { error: plan };
  if (error instanceof ApiError && error.status === 409) {
    return { error: t.setup.dentists.memberTaken };
  }
  console.error(error);
  return { error: t.errors.generic };
}

export async function saveDentistAction(
  id: string | null,
  input: unknown,
): Promise<SaveDentistResult> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = (id ? updateDentistSchema : createDentistSchema).safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  let saved: SavedDentistDto;
  try {
    saved = await apiFetch<SavedDentistDto>(id ? `/dentists/${encodeURIComponent(id)}` : "/dentists", {
      method: id ? "PATCH" : "POST",
      token,
      body: parsed.data,
    });
  } catch (error) {
    if (parsed.data.inviteEmail && error instanceof ApiError && error.status === 409) {
      return { error: t.setup.dentists.emailTaken };
    }
    return failure(error);
  }
  revalidatePath("/settings/dentists");
  return {
    ok: true,
    link: saved.invitation?.link,
  };
}

export async function setDentistActiveAction(id: string, active: boolean): Promise<{ error?: string }> {
  const { token } = await requireSession(["OWNER"]);
  try {
    await apiFetch(`/dentists/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body: { active },
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    throw error;
  }
  revalidatePath("/settings/dentists");
  return {};
}

export async function saveAvailabilityAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  // The API checks that a dentist only changes their own.
  const { token } = await requireSession(["OWNER", "DENTIST"]);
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
  hoursChanged();
  return { ok: true };
}

/** Back to the clinic's hours, now and whenever those change. */
export async function followClinicHoursAction(id: string): Promise<ActionResult> {
  const { token } = await requireSession(["OWNER", "DENTIST"]);
  try {
    await apiFetch(`/dentists/${encodeURIComponent(id)}/availability`, { method: "DELETE", token });
  } catch (error) {
    return failure(error);
  }
  hoursChanged();
  return { ok: true };
}

export async function saveClinicHoursAction(input: unknown): Promise<ActionResult> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = weeklyAvailabilitySchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch("/organization/hours", { method: "PUT", token, body: parsed.data });
  } catch (error) {
    return failure(error);
  }
  hoursChanged();
  return { ok: true };
}

function hoursChanged() {
  revalidatePath("/settings", "layout");
  revalidatePath("/appointments");
}
