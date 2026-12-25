"use server";

import { revalidatePath } from "next/cache";
import {
  bookLeadSchema,
  createInteractionSchema,
  createLeadSchema,
  moveLeadSchema,
  updateLeadSchema,
  winBackFollowUpsSchema,
  type LeadDetailDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type CrmResult = { ok?: boolean; error?: string };

const lead = (id: string) => `/crm/leads/${encodeURIComponent(id)}`;

function refresh() {
  revalidatePath("/crm");
  revalidatePath("/overview");
  revalidatePath("/follow-ups");
  revalidatePath("/patients/[id]", "page");
}

/** Runs a change and refreshes the pages that show it; `conflict` is what a 409 means here. */
async function change(call: (token: string) => Promise<unknown>, conflict?: string): Promise<CrmResult> {
  const { token } = await requireSession();
  try {
    await call(token);
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (error instanceof ApiError) {
      if (error.status === 409 && conflict) return { error: conflict };
      if (error.status === 404) return { error: t.crm.gone };
    }
    console.error(error);
    return { error: t.errors.generic };
  }
  refresh();
  return { ok: true };
}

export async function saveLeadAction(id: string | null, input: unknown): Promise<CrmResult> {
  const parsed = (id ? updateLeadSchema : createLeadSchema).safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return change((token) =>
    apiFetch(id ? lead(id) : "/crm/leads", { method: id ? "PATCH" : "POST", token, body: parsed.data }),
  );
}

export async function moveLeadAction(id: string, input: unknown): Promise<CrmResult> {
  const parsed = moveLeadSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return change((token) => apiFetch(`${lead(id)}/stage`, { method: "POST", token, body: parsed.data }));
}

export async function deleteLeadAction(id: string): Promise<CrmResult> {
  return change((token) => apiFetch(lead(id), { method: "DELETE", token }));
}

export async function leadAction(id: string): Promise<LeadDetailDto | null> {
  const { token } = await requireSession();
  try {
    return await apiFetch<LeadDetailDto>(lead(id), { token });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) console.error(error);
    return null;
  }
}

/** Notes a contact with someone who asked, and when to call again. */
export async function logLeadAction(id: string, input: unknown, nextActionOn?: string | null): Promise<CrmResult> {
  const parsed = createInteractionSchema.safeParse(input);
  const next = updateLeadSchema.safeParse({ nextActionOn });
  if (!parsed.success || !next.success) return { error: t.errors.invalid };
  return change(async (token) => {
    await apiFetch(`${lead(id)}/interactions`, { method: "POST", token, body: parsed.data });
    if (nextActionOn !== undefined) await apiFetch(lead(id), { method: "PATCH", token, body: next.data });
  });
}

export async function bookLeadAction(id: string, input: unknown): Promise<CrmResult> {
  const { token } = await requireSession();
  const parsed = bookLeadSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`${lead(id)}/book`, {
      method: "POST",
      token,
      body: { ...parsed.data, startsAt: parsed.data.startsAt.toISOString() },
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (error instanceof ApiError) {
      const message = (error.body as { message?: string } | undefined)?.message ?? "";
      if (error.status === 409) {
        return { error: message.includes("no longer free") ? t.calendar.slotTaken : t.crm.alreadyBooked };
      }
      if (error.status === 422) return { error: t.calendar.outsideHours };
      if (error.status === 404) return { error: t.crm.gone };
    }
    console.error(error);
    return { error: t.errors.generic };
  }
  refresh();
  revalidatePath("/appointments");
  revalidatePath("/patients");
  return { ok: true };
}

export async function logPatientAction(id: string, input: unknown): Promise<CrmResult> {
  const parsed = createInteractionSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return change((token) =>
    apiFetch(`/crm/patients/${encodeURIComponent(id)}/interactions`, { method: "POST", token, body: parsed.data }),
  );
}

export async function winBackFollowUpsAction(input: unknown): Promise<CrmResult & { created?: number }> {
  const parsed = winBackFollowUpsSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  let created = 0;
  const result = await change(async (token) => {
    ({ created } = await apiFetch<{ created: number }>("/crm/win-back/follow-ups", {
      method: "POST",
      token,
      body: parsed.data,
    }));
  }, t.crm.alreadyFollowed);
  return { ...result, created };
}

export async function setRecallOptOutAction(id: string, recallOptOut: boolean): Promise<CrmResult> {
  return change((token) =>
    apiFetch(`/patients/${encodeURIComponent(id)}`, { method: "PATCH", token, body: { recallOptOut } }),
  );
}
