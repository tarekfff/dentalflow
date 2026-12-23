"use server";

import { revalidatePath } from "next/cache";
import {
  createInvitationSchema,
  type CreatedInvitationDto,
} from "@dentalflow/validation";
import { ApiError, apiFetch, planError } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export type InviteState = { error?: string; link?: string };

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
    return { link: invitation.link };
  } catch (error) {
    const plan = planError(error);
    if (plan) return { error: plan };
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
