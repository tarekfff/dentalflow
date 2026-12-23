import "server-only";
import { healthResponseSchema, planErrorSchema, type HealthResponse } from "@dentalflow/validation";
import { planMessage } from "./plan-reason";

export const API_URL = process.env.API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API responded ${status}`);
  }
}

/**
 * The clinic's plan does not allow it (402): the `error` an action returns, which
 * opens the upgrade window. Undefined for any other error.
 */
export function planError(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.status !== 402) return undefined;
  const { data } = planErrorSchema.safeParse(error.body);
  if (data?.code === "PLAN_FEATURE") return planMessage(data.feature);
  if (data?.code === "PLAN_LIMIT") return planMessage(data.limit);
  return planMessage("expired");
}

/**
 * Calls the NestJS API from the Next.js server. Pass the session token to act
 * as the logged-in user; the browser never talks to the API directly.
 */
export async function apiFetch<T>(
  path: string,
  { token, body, ...init }: Omit<RequestInit, "body"> & { token?: string; body?: unknown } = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("content-type", "application/json");

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

export type HealthResult =
  | { reachable: true; health: HealthResponse }
  | { reachable: false; error: string };

/** Calls the NestJS `GET /health` endpoint from the Next.js server. */
export async function getApiHealth(): Promise<HealthResult> {
  try {
    const res = await fetch(`${API_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    // 503 still carries a health body that says which dependency is down.
    const health = healthResponseSchema.parse(await res.json());
    return { reachable: true, health };
  } catch (error) {
    return {
      reachable: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
