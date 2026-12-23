"use client";

import { useState, useTransition } from "react";
import type { z } from "zod";
import { zodFormOptions } from "@/lib/form-errors";
import type { AdminResult } from "../actions";

/** Checks a form with its shared schema, saves it, and says how it went. */
export function useSave<S extends z.ZodType>(schema: S, save: (input: z.output<S>) => Promise<AdminResult>) {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, { message: string }>>({});

  return {
    pending,
    saved,
    error,
    fields,
    /** Something changed since the last save. */
    touch: () => setSaved(false),
    submit: (input: unknown) => {
      const parsed = schema.safeParse(input, zodFormOptions);
      setFields(
        Object.fromEntries((parsed.error?.issues ?? []).map((i) => [String(i.path[0]), { message: i.message }])),
      );
      setSaved(false);
      if (!parsed.success) return;
      startTransition(async () => {
        const result = await save(parsed.data);
        setError(result.error);
        setSaved(!!result.ok);
      });
    },
  };
}

/** An emptied number field is null; anything else that is no number fails the schema. */
export function numberOrNull(value: string): number | null {
  return value.trim() === "" ? null : Number(value);
}
