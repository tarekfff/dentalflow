import "server-only";
import { cache } from "react";
import type { SubscriptionDto } from "@dentalflow/validation";
import { apiFetch } from "./api";
import { requireSession } from "./session";

/** The clinic's plan, what it uses of it, and the offer. Read once per request. */
export const getSubscription = cache(async (): Promise<SubscriptionDto> => {
  const { token } = await requireSession();
  return apiFetch<SubscriptionDto>("/subscription", { token });
});
