"use server";

import { revalidatePath } from "next/cache";
import {
  addDays,
  cancelAppointmentSchema,
  createAppointmentSchema,
  freeSlotsQuerySchema,
  isoWeekday,
  moveAppointmentSchema,
  updateAppointmentStatusSchema,
  zonedDate,
  type AppointmentDto,
  type AppointmentHistoryDto,
  type AvailabilitySlot,
  type DentistDto,
  type FreeSlotDto,
  type PatientListDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type CalendarResult = { ok?: boolean; error?: string };

function failure(error: unknown): CalendarResult {
  const plan = planError(error);
  if (plan) return { error: plan };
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

export interface FreeSlots {
  slots: FreeSlotDto[];
  /** Why there are none. */
  empty?: {
    reason: "past" | "noHours" | "dayOff" | "full";
    /** Where to see or set the hours, for those who can. */
    hoursHref?: string;
    /** The dentist's next working day, "YYYY-MM-DD". */
    nextDay?: string;
  };
}

export async function freeSlotsAction(input: unknown): Promise<FreeSlots> {
  const { token, user } = await requireSession();
  const parsed = freeSlotsQuerySchema.safeParse(input);
  if (!parsed.success) return { slots: [] };
  const { serviceId, dentistId, date } = parsed.data;
  const query = new URLSearchParams({ serviceId, date });
  if (dentistId) query.set("dentistId", dentistId);
  const slots = await apiFetch<FreeSlotDto[]>(`/appointments/free-slots?${query}`, { token });
  if (slots.length > 0 || !dentistId) return { slots };

  if (date < zonedDate(new Date(), user.organization.timezone)) return { slots, empty: { reason: "past" } };
  const path = `/dentists/${encodeURIComponent(dentistId)}`;
  const [dentist, hours] = await Promise.all([
    apiFetch<DentistDto>(path, { token }),
    apiFetch<AvailabilitySlot[]>(`${path}/availability`, { token }),
  ]);
  const works = (day: string) => hours.some((h) => h.weekday === isoWeekday(day));
  if (hours.length === 0) {
    const owner = user.role === "OWNER";
    return {
      slots,
      empty: {
        reason: "noHours",
        hoursHref:
          owner && !dentist.customHours
            ? "/settings/hours"
            : owner || dentist.userId === user.id
              ? `/settings/dentists/${dentist.id}`
              : undefined,
      },
    };
  }
  if (works(date)) return { slots, empty: { reason: "full" } };
  let nextDay = addDays(date, 1);
  while (!works(nextDay)) nextDay = addDays(nextDay, 1);
  return { slots, empty: { reason: "dayOff", hoursHref: `/settings/dentists/${dentist.id}`, nextDay } };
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
