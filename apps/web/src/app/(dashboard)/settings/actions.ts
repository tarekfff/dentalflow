"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  createInvitationSchema,
  type CreatedInvitationDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type InviteState = { error?: string; link?: string };

/** The web app's own origin, so the copied link works on any deployment. */
async function appOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function inviteAction(input: unknown): Promise<InviteState> {
  const { token } = await requireSession(["OWNER"]);
  const parsed = createInvitationSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  try {
    const invitation = await apiFetch<CreatedInvitationDto>("/invitations", {
      method: "POST",
      token,
      body: parsed.data,
    });
    revalidatePath("/settings");
    return { link: `${await appOrigin()}/invite/${invitation.token}` };
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return { error: t.settings.alreadyInClinic };
    }
    console.error(error);
    return { error: t.errors.generic };
  }
}

export async function revokeInvitationAction(id: string): Promise<void> {
  const { token } = await requireSession(["OWNER"]);
  await apiFetch(`/invitations/${encodeURIComponent(id)}`, { method: "DELETE", token });
  revalidatePath("/settings");
}
