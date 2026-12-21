import "server-only";
import { healthResponseSchema, type HealthResponse } from "@dentalflow/validation";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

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
