"use server";

import { revalidatePath } from "next/cache";
import {
  whatsappPairingSchema,
  type WhatsappLinkDto,
  type WhatsappPairingCodeDto,
  type WhatsappStatusDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type WhatsappResult = { status?: WhatsappStatusDto; error?: string };

async function change(path: "connect" | "cancel" | "disconnect"): Promise<WhatsappResult> {
  const { token } = await requireSession(["OWNER"]);
  try {
    const status = await apiFetch<WhatsappStatusDto>(`/whatsapp/${path}`, {
      method: "POST",
      token,
      // Unlinking waits for WhatsApp.
      signal: AbortSignal.timeout(90_000),
    });
    revalidatePath("/", "layout");
    return { status };
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (error instanceof ApiError && error.status === 503) return { error: t.whatsapp.notAnswering };
    console.error(error);
    return { error: t.errors.generic };
  }
}

export async function connectWhatsappAction(): Promise<WhatsappResult> {
  return change("connect");
}

export async function cancelWhatsappAction(): Promise<WhatsappResult> {
  return change("cancel");
}

export async function disconnectWhatsappAction(): Promise<WhatsappResult> {
  return change("disconnect");
}

/** Asked every few seconds while linking. Null: no answer this time. */
export async function whatsappLinkAction(): Promise<WhatsappLinkDto | null> {
  const { token } = await requireSession(["OWNER"]);
  return apiFetch<WhatsappLinkDto>("/whatsapp/link", { token, signal: AbortSignal.timeout(25_000) }).catch(() => null);
}

export async function whatsappCodeAction(phone: string): Promise<{ code?: string; error?: string }> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = whatsappPairingSchema.safeParse({ phone });
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    return await apiFetch<WhatsappPairingCodeDto>("/whatsapp/pairing-code", {
      method: "POST",
      token,
      body: parsed.data,
      signal: AbortSignal.timeout(70_000),
    });
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
    if (!(error instanceof ApiError)) console.error(error);
    return { error: t.whatsapp.codeRefused };
  }
}
