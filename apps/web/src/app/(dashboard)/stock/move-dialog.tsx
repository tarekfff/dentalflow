"use client";

import { useId, useState, useTransition } from "react";
import type { StockItemDto, StockMovementKind } from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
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
import { Label } from "@/components/ui/label";
import { t } from "@/i18n/fr";
import { countStockAction, moveStockAction } from "./actions";

const l = t.stock;

export interface StockMove {
  item: StockItemDto;
  kind: StockMovementKind;
  /** One lot to throw away. */
  lot?: { id: string; quantity: number };
}

/** One change of quantity: used, received (in boxes), lost, or corrected. */
export function MoveDialog({ move: { item, kind, lot }, onClose }: { move: StockMove; onClose: () => void }) {
  const uid = useId();
  const [quantity, setQuantity] = useState<number | null>(kind === "COUNTED" ? item.quantity : (lot?.quantity ?? 1));
  const [expiresOn, setExpiresOn] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const words = l.moves[kind];
  const boxes = kind === "RECEIVED" && item.packSize > 1;
  const units = (quantity ?? 0) * (boxes ? item.packSize : 1);
  const after = kind === "RECEIVED" ? item.quantity + units : item.quantity - units;
  const enough = kind === "RECEIVED" || kind === "COUNTED" || units <= (lot?.quantity ?? item.quantity);
  const hint = kind === "RECEIVED"
    ? [boxes ? l.makes(quantityOf(units, item.unit)) : null, l.afterReceiving(quantityOf(after, item.unit))]
        .filter(Boolean)
        .join(" ")
    : kind === "COUNTED"
      ? undefined
      : enough
        ? lot
          ? undefined
          : l.afterwards(quantityOf(after, item.unit))
        : l.notEnough(lot?.quantity ?? item.quantity);

  const submit = () =>
    startTransition(async () => {
      const result = await (kind === "COUNTED"
        ? countStockAction({ items: [{ itemId: item.id, quantity }] })
        : moveStockAction(
            item.id,
            kind === "RECEIVED"
              ? { kind, quantity: units, expiresOn, lotNumber }
              : { kind, quantity: units, note, lotId: lot?.id },
          ));
      if (result.ok) onClose();
      else setError(result.error);
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{words.title}</DialogTitle>
            <DialogDescription>
              {item.name}. {l.left(quantityOf(item.quantity, item.unit))}
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-quantity`}>{kind === "RECEIVED" && !boxes ? l.receive : words.label}</Label>
            <NumberStepper
              id={`${uid}-quantity`}
              value={quantity}
              min={kind === "COUNTED" ? 0 : 1}
              onChange={setQuantity}
              autoFocus
            />
            {hint ? (
              <p className={enough ? "text-muted-foreground text-sm" : "text-destructive text-sm"} aria-live="polite">
                {hint}
              </p>
            ) : null}
          </div>
          {kind === "RECEIVED" ? (
            <div className="grid items-start gap-4">
              <FormField
                id={`${uid}-expires`}
                type="date"
                label={l.expiry}
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
              <FormField
                id={`${uid}-lot`}
                label={l.lotNumber}
                autoComplete="off"
                maxLength={60}
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
              />
            </div>
          ) : null}
          {kind === "LOST" ? (
            <FormField
              id={`${uid}-note`}
              label={l.reason}
              placeholder={l.reasonPlaceholder}
              autoComplete="off"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t.setup.cancel}
            </Button>
            <Button
              type="submit"
              variant={kind === "LOST" ? "destructive" : "default"}
              disabled={pending || quantity === null || !enough || (kind !== "COUNTED" && quantity === 0)}
            >
              {words.action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
