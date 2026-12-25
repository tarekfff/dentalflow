"use client";

import { useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import type { StockItemDto, TreatmentSuppliesDto } from "@dentalflow/validation";
import { ServiceIcon } from "@/components/booking/parts";
import { FormError } from "@/components/form-field";
import { NativeSelect } from "@/components/native-select";
import { useUpgrade } from "@/components/plans/upgrade";
import { quantityOf } from "@/components/stock/level";
import { NumberStepper } from "@/components/stock/number-stepper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney } from "@/lib/numbers";
import { t } from "@/i18n/fr";
import { setTreatmentAction } from "./actions";

const l = t.stock;

/** What leaves the stock by itself when a visit is completed. */
export function Treatments({ treatments, items }: { treatments: TreatmentSuppliesDto[]; items: StockItemDto[] }) {
  const upgrade = useUpgrade();
  const [editing, setEditing] = useState<TreatmentSuppliesDto | null>(null);
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4" data-testid="treatments">
        {treatments.map((s) => (
          <li
            key={s.id}
            data-treatment={s.name}
            className="bg-card shadow-surface flex items-start gap-3.5 rounded-2xl border p-4 text-sm"
          >
            <ServiceIcon service={s} />
            <div className="grid min-w-0 flex-1 gap-2">
              <span className="grid gap-0.5">
                <span className="font-semibold">{s.name}</span>
                <span className="text-muted-foreground text-xs">
                  {s.items.length === 0
                    ? l.treatmentEmpty
                    : s.cost !== null
                      ? l.treatmentCost(formatMoney(s.cost))
                      : null}
                </span>
              </span>
              {s.items.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {s.items.map((i) => (
                    <li key={i.itemId} className="bg-secondary rounded-full px-2.5 py-1 text-xs">
                      <span className="font-semibold tabular-nums">{i.quantity} ×</span> {i.name}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label={l.treatmentEdit(s.name)}
              onClick={() => !upgrade.blocked() && setEditing(s)}
            >
              <SlidersHorizontal />
              {l.treatmentSet}
            </Button>
          </li>
        ))}
      </ul>
      {editing ? <TreatmentDialog treatment={editing} items={items} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

function TreatmentDialog({
  treatment,
  items,
  onClose,
}: {
  treatment: TreatmentSuppliesDto;
  items: StockItemDto[];
  onClose: () => void;
}) {
  const [lines, setLines] = useState<{ itemId: string; name: string; unit: string; quantity: number | null }[]>(
    treatment.items,
  );
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const others = items.filter((i) => !lines.some((line) => line.itemId === i.id));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await setTreatmentAction(treatment.id, {
                items: lines
                  .filter((line) => line.quantity)
                  .map(({ itemId, quantity }) => ({ itemId, quantity })),
              });
              if (result.ok) onClose();
              else setError(result.error);
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{l.treatmentDialog(treatment.name)}</DialogTitle>
            <DialogDescription>{l.treatmentDialogHint}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          {lines.length > 0 ? (
            <ul className="divide-y border-y text-sm">
              {lines.map((line) => (
                <li key={line.itemId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                  <span className="grid min-w-0 flex-1 basis-24">
                    <span className="font-medium">{line.name}</span>
                    <span className="text-muted-foreground text-xs">{quantityOf(line.quantity ?? 0, line.unit)}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <NumberStepper
                      aria-label={l.treatmentQuantity(line.name)}
                      value={line.quantity}
                      min={1}
                      onChange={(quantity) =>
                        setLines((all) => all.map((x) => (x.itemId === line.itemId ? { ...x, quantity } : x)))
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={l.treatmentRemove(line.name)}
                      onClick={() => setLines((all) => all.filter((x) => x.itemId !== line.itemId))}
                    >
                      <X />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {others.length > 0 ? (
            <NativeSelect
              aria-label={l.treatmentAdd}
              value=""
              onChange={(e) => {
                const item = items.find((i) => i.id === e.target.value);
                if (item) setLines((all) => [...all, { itemId: item.id, name: item.name, unit: item.unit, quantity: 1 }]);
              }}
            >
              <option value="">{l.treatmentAdd}</option>
              {others.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </NativeSelect>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t.setup.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {l.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
