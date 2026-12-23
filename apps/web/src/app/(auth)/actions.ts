"use server";

import { redirect } from "next/navigation";
import {
  acceptInvitationSchema,
  loginSchema,
  signUpWithPlanSchema,
  type AuthResponse,
} from "@dentalflow/validation";
import { ApiError, apiFetch } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";
import { t } from "@/i18n/fr";

export interface FormState {
  error?: string;
}

function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/overview";
}

async function startSession(
  path: string,
  body: unknown,
  errors: Record<number, string>,
  next?: unknown,
): Promise<FormState> {
  try {
    const res = await apiFetch<AuthResponse>(path, { method: "POST", body });
    await setSessionCookie(res.accessToken);
  } catch (error) {
    if (error instanceof ApiError && errors[error.status]) {
      return { error: errors[error.status] };
    }
    console.error(error);
    return { error: t.errors.generic };
  }
  redirect(safeNext(next));
}

export async function loginAction(input: unknown, next?: string): Promise<FormState> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: t.auth.wrongCredentials };
  return startSession(
    "/auth/login",
    parsed.data,
    { 401: t.auth.wrongCredentials, 403: t.auth.noClinic },
    next,
  );
}

export async function signUpAction(input: unknown): Promise<FormState> {
  const parsed = signUpWithPlanSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return startSession("/auth/signup", parsed.data, { 409: t.auth.emailTaken });
}

export async function acceptInvitationAction(input: unknown): Promise<FormState> {
  const parsed = acceptInvitationSchema.safeParse(input);
  if (!parsed.success) return { error: t.errors.invalid };
  return startSession("/invitations/accept", parsed.data, {
    400: t.errors.required,
    401: t.auth.wrongPassword,
    402: t.plans.inviteBlocked,
    404: t.auth.inviteInvalid,
    409: t.auth.alreadyMember,
    410: t.auth.inviteInvalid,
  });
}
