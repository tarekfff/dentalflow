import type { ComponentProps, ReactNode } from "react";
import { PlanNotice } from "@/components/plans/upgrade";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { localizeError } from "@/lib/form-errors";
import { planReason } from "@/lib/plan-reason";

/** A labelled input with its validation message. */
export function FormField({
  id,
  label,
  error,
  hint,
  trailing,
  className,
  ...props
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: { message?: string };
  hint?: string;
  /** A control placed at the end of the input. */
  trailing?: ReactNode;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cn(trailing && "pe-10", className)}
          {...props}
        />
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-destructive text-sm">
          {localizeError(error.message)}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The error of an action. When the plan stopped it, this opens the upgrade window. */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  const reason = planReason(message);
  if (reason) return <PlanNotice message={message} reason={reason} />;
  return (
    <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2.5 text-sm font-medium">
      {message}
    </p>
  );
}
