import type { z } from "zod";
import { t } from "@/i18n/fr";

/** French messages for the shared Zod schemas, used when validating forms. */
export const frenchErrors: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case "too_small":
      if (issue.origin === "number") return t.errors.tooSmallNumber(Number(issue.minimum));
      return issue.minimum === 1
        ? t.errors.required
        : t.errors.tooShort(Number(issue.minimum));
    case "too_big":
      if (issue.origin === "number") return t.errors.tooBigNumber(Number(issue.maximum));
      return t.errors.tooLong(Number(issue.maximum));
    case "not_multiple_of":
      return t.errors.multipleOf(Number(issue.divisor));
    case "invalid_format":
      if (issue.format === "regex") return t.errors.invalid;
      return issue.format === "email" ? t.errors.invalidEmail : t.errors.invalid;
    case "invalid_type":
      return issue.input === undefined ? t.errors.required : t.errors.invalid;
    case "custom":
      if (issue.message === "Time ranges overlap") return t.setup.hours.overlap;
      if (issue.message === "End must be after start") return t.setup.hours.endAfterStart;
      return t.errors.invalid;
    default:
      return t.errors.invalid;
  }
};

export const zodFormOptions = { error: frenchErrors };
