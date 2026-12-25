"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

/** A whole number to type, or to change with the thumb. An empty field is null. */
export function NumberStepper({
  value,
  onChange,
  min = 0,
  className,
  ...props
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  className?: string;
  id?: string;
  "aria-label"?: string;
  autoFocus?: boolean;
}) {
  const step = (by: number) => onChange(Math.max(min, (value ?? 0) + by));
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button type="button" variant="outline" size="icon" aria-label={t.stock.less} onClick={() => step(-1)}>
        <Minus />
      </Button>
      <Input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        value={value ?? ""}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 7);
          onChange(digits === "" ? null : Number(digits));
        }}
        className="h-9 w-16 px-1 text-center font-medium tabular-nums"
      />
      <Button type="button" variant="outline" size="icon" aria-label={t.stock.plus} onClick={() => step(1)}>
        <Plus />
      </Button>
    </div>
  );
}
