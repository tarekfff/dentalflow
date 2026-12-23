"use server";

import {
  bookingWhatsappSchema,
  publicBookingSchema,
  publicFreeSlotsQuerySchema,
  rescheduleBookingSchema,
  type FreeSlotDto,
  type PublicBookingCreatedDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";

export type PublicResult = { ok?: boolean; token?: string; error?: string };

const enc = encodeURIComponent;

function failure(error: unknown): PublicResult {
  if (error instanceof ApiError) {
    if (error.status === 403) return { error: t.plans.bookingClosedShort };
    if (error.status === 409) return { error: t.booking.slotTaken };
    if (error.status === 400) return { error: t.booking.tooLate };
    if (error.status === 404) return { error: t.booking.linkNotFound };
  }
  console.error(error);
  return { error: t.errors.generic };
}

export async function publicFreeSlotsAction(slug: string, input: unknown): Promise<FreeSlotDto[]> {
  const parsed = publicFreeSlotsQuerySchema.safeParse(input);
  if (!parsed.success) return [];
  const query = new URLSearchParams({ serviceId: parsed.data.serviceId, date: parsed.data.date });
  if (parsed.data.dentistId) query.set("dentistId", parsed.data.dentistId);
  return apiFetch<FreeSlotDto[]>(`/public/clinics/${enc(slug)}/free-slots?${query}`);
}

export async function publicBookAction(slug: string, input: unknown): Promise<PublicResult> {
  const parsed = publicBookingSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    const created = await apiFetch<PublicBookingCreatedDto>(`/public/clinics/${enc(slug)}/bookings`, {
      method: "POST",
      body: { ...parsed.data, startsAt: parsed.data.startsAt.toISOString() },
    });
    return { ok: true, token: created.manageToken };
  } catch (error) {
    return failure(error);
  }
}

export async function cancelBookingAction(token: string): Promise<PublicResult> {
  try {
    await apiFetch(`/public/bookings/${enc(token)}/cancel`, { method: "POST" });
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

export async function bookingWhatsappAction(token: string, input: unknown): Promise<PublicResult> {
  const parsed = bookingWhatsappSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/public/bookings/${enc(token)}/whatsapp`, { method: "POST", body: parsed.data });
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}

export async function rescheduleBookingAction(token: string, input: unknown): Promise<PublicResult> {
  const parsed = rescheduleBookingSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    await apiFetch(`/public/bookings/${enc(token)}/reschedule`, {
      method: "POST",
      body: { startsAt: parsed.data.startsAt.toISOString() },
    });
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
