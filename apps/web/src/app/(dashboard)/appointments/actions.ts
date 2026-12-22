"use server";

import { revalidatePath } from "next/cache";
import {
  cancelAppointmentSchema,
  createAppointmentSchema,
  freeSlotsQuerySchema,
  moveAppointmentSchema,
  updateAppointmentStatusSchema,
  type AppointmentDto,
  type AppointmentHistoryDto,
  type FreeSlotDto,
  type PatientListDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type CalendarResult = { ok?: boolean; error?: string };

function failure(error: unknown): CalendarResult {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      const message = (error.body as { message?: string } | undefined)?.message ?? "";
      if (message.includes("no longer free")) return { error: t.calendar.slotTaken };
      if (message.includes("follow-up")) return { error: t.calendar.followUpClosed };
      return { error: t.calendar.cannotMove };
    }
    if (error.status === 422) return { error: t.calendar.outsideHours };
  }
  console.error(error);
  return { error: t.errors.generic };
}

function refresh() {
  revalidatePath("/appointments");
  revalidatePath("/overview");
  revalidatePath("/follow-ups");
  revalidatePath("/patients/[id]", "page");
}

export async function searchPatientsAction(q: string): Promise<PatientListDto["items"]> {
  const { token } = await requireSession();
  const query = new URLSearchParams({ pageSize: "8" });
  if (q.trim()) query.set("q", q.trim());
  const list = await apiFetch<PatientListDto>(`/patients?${query}`, { token });
  return list.items;
}

export async function freeSlotsAction(input: unknown): Promise<FreeSlotDto[]> {
  const { token } = await requireSession();
  const parsed = freeSlotsQuerySchema.safeParse(input);
  if (!parsed.success) return [];
  const query = new URLSearchParams({ serviceId: parsed.data.serviceId, date: parsed.data.date });
  if (parsed.data.dentistId) query.set("dentistId", parsed.data.dentistId);
  return apiFetch<FreeSlotDto[]>(`/appointments/free-slots?${query}`, { token });
}

export async function createAppointmentAction(input: unknown): Promise<CalendarResult> {
  const { token } = await requireSession();
  const parsed = createAppointmentSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch<AppointmentDto>("/appointments", {
      method: "POST",
      token,
      body: { ...parsed.data, startsAt: parsed.data.startsAt.toISOString() },
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export async function moveAppointmentAction(id: string, input: unknown): Promise<CalendarResult> {
  const { token } = await requireSession();
  const parsed = moveAppointmentSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/appointments/${encodeURIComponent(id)}/move`, {
      method: "PATCH",
      token,
      body: { ...parsed.data, startsAt: parsed.data.startsAt.toISOString() },
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export async function cancelAppointmentAction(id: string, input: unknown): Promise<CalendarResult> {
  const { token } = await requireSession();
  const parsed = cancelAppointmentSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/appointments/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      token,
      body: parsed.data,
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export async function setAppointmentStatusAction(id: string, status: string): Promise<CalendarResult> {
  const { token } = await requireSession();
  const parsed = updateAppointmentStatusSchema.safeParse({ status });
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/appointments/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      token,
      body: parsed.data,
    });
  } catch (error) {
    return failure(error);
  }
  refresh();
  return { ok: true };
}

export async function appointmentHistoryAction(id: string): Promise<AppointmentHistoryDto | null> {
  const { token } = await requireSession();
  try {
    return await apiFetch<AppointmentHistoryDto>(`/appointments/${encodeURIComponent(id)}/history`, { token });
  } catch (error) {
    console.error(error);
    return null;
  }
}
