import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import type { PlanLines } from "./plan-lines";

/** What a plan includes, on a light ground or on the dark pricing card. */
export function PlanList({ lines, onDark = false, className }: PlanLines & { onDark?: boolean; className?: string }) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {lines.map(({ text, soon }) => (
        <li key={text} className="flex items-start gap-3">
          {soon ? (
            <span
              aria-hidden
              className="mt-1.5 ms-0.5 me-0.5 size-3 shrink-0 rounded-full border-2 border-current opacity-60"
            />
          ) : (
            <Check
              aria-hidden
              strokeWidth={2.5}
              className={cn("mt-1 size-4 shrink-0", onDark ? "text-ink-muted" : "text-primary")}
            />
          )}
          <span>
            {text}
            {soon ? (
              <span className={cn("whitespace-nowrap", onDark ? "text-ink-muted" : "text-muted-foreground")}>
                {" "}
                ({t.plans.soon})
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
