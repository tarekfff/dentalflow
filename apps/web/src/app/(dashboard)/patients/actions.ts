"use server";

import { revalidatePath } from "next/cache";
import { patientSchema, updatePatientSchema, type PatientDto } from "@dentalflow/validation";
import { apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type PatientActionResult = { id?: string; error?: string };

export async function savePatientAction(
  id: string | null,
  input: unknown,
): Promise<PatientActionResult> {
  const { token } = await requireSession();
  const parsed = (id ? updatePatientSchema : patientSchema).safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    const patient = await apiFetch<PatientDto>(
      id ? `/patients/${encodeURIComponent(id)}` : "/patients",
      { method: id ? "PATCH" : "POST", token, body: parsed.data },
    );
    revalidatePath("/patients");
    if (id) revalidatePath(`/patients/${id}`);
    return { id: patient.id };
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    console.error(error);
    return { error: t.errors.generic };
  }
}

export async function setPatientArchivedAction(id: string, archived: boolean): Promise<{ error?: string }> {
  const { token } = await requireSession();
  try {
    await apiFetch(`/patients/${encodeURIComponent(id)}`, {
      method: "PATCH",
      token,
      body: { archived },
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    throw error;
  }
  revalidatePath("/patients");
  revalidatePath(`/patients/${id}`);
  return {};
}
