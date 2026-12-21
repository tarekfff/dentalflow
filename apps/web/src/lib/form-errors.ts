import type { z } from "zod";
import { t } from "@/i18n/fr";

/** French messages for the shared Zod schemas, used when validating forms. */
export const frenchErrors: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "too_small":
      return issue.minimum === 1
        ? t.errors.required
        : t.errors.tooShort(Number(issue.minimum));
    case "too_big":
      return t.errors.tooLong(Number(issue.maximum));
    case "invalid_format":
      return issue.format === "email" ? t.errors.invalidEmail : t.errors.invalid;
    case "invalid_type":
      return issue.input === undefined ? t.errors.required : t.errors.invalid;
    default:
      return t.errors.invalid;
  }
};

export const zodFormOptions = { error: frenchErrors };
