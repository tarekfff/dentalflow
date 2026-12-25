"use client";

import { useState, useTransition, type ReactNode } from "react";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { quantityOf } from "@/components/stock/level";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { createItemsAction } from "./actions";
import { STARTER_PRODUCTS } from "./starter-products";

const l = t.stock;

/** An empty stock starts from a list to tick, not from an empty form. */
export function StarterList({ children }: { children: ReactNode }) {
  const upgrade = useUpgrade();
  /** Quantity typed by product; a missing one is not ticked. */
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(STARTER_PRODUCTS.map((p) => [p.name, ""])),
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const count = Object.keys(picked).length;

  const toggle = (name: string) =>
    setPicked((current) => {
      const next = { ...current };
      if (name in next) delete next[name];
      else next[name] = "";
      return next;
    });

  const submit = () => {
    if (upgrade.blocked()) return;
    startTransition(async () => {
      const items = STARTER_PRODUCTS.filter((p) => p.name in picked).map((p) => ({
        ...p,
        quantity: Number(picked[p.name] || 0),
      }));
      setError((await createItemsAction({ items })).error);
    });
  };

  return (
    <Card data-testid="stock-starter">
      <CardHeader>
        <CardTitle className="text-lg">{l.starterTitle}</CardTitle>
        <CardDescription>{l.starterText}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        <FormError message={error} />
        <ul className="grid gap-2 md:grid-cols-2">
          {STARTER_PRODUCTS.map((p) => {
            const on = p.name in picked;
            return (
              <li
                key={p.name}
                className={cn("flex items-center gap-3 rounded-xl border p-3 text-sm", on ? "bg-accent/50" : "opacity-70")}
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="accent-primary size-4.5 shrink-0"
                    checked={on}
                    onChange={() => toggle(p.name)}
                  />
                  <span className="grid min-w-0">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="text-muted-foreground truncate text-xs">
                      {l.alertAt(quantityOf(p.minQuantity, p.unit))}
                    </span>
                  </span>
                </label>
                <Input
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  disabled={!on}
                  aria-label={l.starterQuantity(p.name)}
                  className="bg-card h-9 w-20 text-center tabular-nums"
                  value={picked[p.name] ?? ""}
                  onChange={(e) =>
                    setPicked((c) => ({ ...c, [p.name]: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                  }
                />
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button size="lg" disabled={pending || count === 0} onClick={submit}>
            {l.starterAdd(count)}
          </Button>
          <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">{children}</span>
        </div>
      </CardContent>
    </Card>
  );
}
