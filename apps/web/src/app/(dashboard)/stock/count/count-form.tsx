"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STOCK_CATEGORIES, type StockItemDto } from "@dentalflow/validation";
import { GroupTitle } from "@/components/follow-ups/parts";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { quantityOf } from "@/components/stock/level";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { countStockAction } from "../actions";

const l = t.stock;

/** One number per product, in the order of the shelves. Only what was typed is saved. */
export function CountForm({ items }: { items: StockItemDto[] }) {
  const router = useRouter();
  const upgrade = useUpgrade();
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const filled = items.filter((i) => counted[i.id]);

  return (
    <form
      method="post"
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (upgrade.blocked()) return;
        startTransition(async () => {
          const result = await countStockAction({
            items: filled.map((i) => ({ itemId: i.id, quantity: Number(counted[i.id]) })),
          });
          if (result.ok) router.push("/stock");
          else setError(result.error);
        });
      }}
    >
      <FormError message={error} />
      <div className="bg-card shadow-surface max-w-3xl overflow-hidden rounded-2xl border text-sm">
        {STOCK_CATEGORIES.map((category) => {
          const own = items.filter((i) => i.category === category);
          if (own.length === 0) return null;
          return (
            <section key={category} aria-label={l.categories[category]} className="not-first:border-t">
              <div className="bg-muted border-b px-4 py-2">
                <GroupTitle count={own.length}>{l.categories[category]}</GroupTitle>
              </div>
              <ul className="divide-y">
                {own.map((item) => {
                  const value = counted[item.id] ?? "";
                  const change = Number(value) - item.quantity;
                  return (
                    <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                      <label htmlFor={`count-${item.id}`} className="grid min-w-0 flex-1 gap-0.5">
                        <span className="font-medium">{item.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {l.countExpected(quantityOf(item.quantity, item.unit))}
                        </span>
                      </label>
                      <span
                        aria-live="polite"
                        className={cn(
                          "w-14 text-end text-xs font-semibold tabular-nums",
                          change < 0 ? "text-destructive" : "text-primary",
                        )}
                      >
                        {value === "" ? null : change === 0 ? l.countSame : l.countChange(change)}
                      </span>
                      <Input
                        id={`count-${item.id}`}
                        aria-label={l.countField(item.name)}
                        inputMode="numeric"
                        autoComplete="off"
                        enterKeyHint="next"
                        className="w-24 text-center tabular-nums"
                        value={value}
                        onChange={(e) =>
                          setCounted((c) => ({ ...c, [item.id]: e.target.value.replace(/\D/g, "").slice(0, 7) }))
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="bg-background/90 sticky bottom-20 z-10 max-w-3xl rounded-2xl py-3 backdrop-blur md:bottom-0">
        <Button type="submit" size="lg" className="max-sm:w-full" disabled={pending || filled.length === 0}>
          {l.countSave(filled.length)}
        </Button>
      </div>
    </form>
  );
}
