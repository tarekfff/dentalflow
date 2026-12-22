import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, SessionUserDto } from "@dentalflow/validation";
import { ApiError, apiFetch } from "./api";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./session-cookie";

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface Session {
  token: string;
  user: SessionUserDto;
}

/**
 * Data access layer: checks the token with the API once per request.
 * Returns null when there is no valid session.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const user = await apiFetch<SessionUserDto>("/auth/me", { token });
    return { token, user };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/** Like getSession, but sends people without a valid session to the login page. */
export async function requireSession(roles?: Role[]): Promise<Session> {
  const session = await getSession();
  // The route handler clears a stale cookie, so the proxy doesn't bounce back.
  if (!session) redirect("/logout");
  if (roles && !roles.includes(session.user.role)) redirect("/overview");
  return session;
}
