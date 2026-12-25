"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createStockItemSchema,
  STOCK_CATEGORIES,
  type CreateStockItemInput,
  type CreateStockItemValues,
  type StockItemDto,
  type SupplierDto,
} from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { NativeSelect } from "@/components/native-select";
import { useUpgrade } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { saveItemAction } from "./actions";

const l = t.stock;
const UNITS = ["unité", "paire", "carpule", "flacon", "seringue", "sachet", "boîte", "rouleau", "kit"];

export function ItemDialog({
  item,
  suppliers,
  owner,
  trigger,
  open: controlled,
  onOpenChange,
}: {
  item?: StockItemDto;
  suppliers: SupplierDto[];
  /** Prices are the owner's. */
  owner: boolean;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const upgrade = useUpgrade();
  const [inner, setInner] = useState(false);
  const setOpen = (next: boolean) => {
    if (next && upgrade.blocked()) return;
    setInner(next);
    onOpenChange?.(next);
  };
  return (
    <Dialog open={controlled ?? inner} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <ItemForm item={item} suppliers={suppliers} owner={owner} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({
  item,
  suppliers,
  owner,
  onClose,
}: {
  item?: StockItemDto;
  suppliers: SupplierDto[];
  owner: boolean;
  onClose: () => void;
}) {
  const uid = useId();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<CreateStockItemInput, unknown, CreateStockItemValues>({
    resolver: zodResolver(createStockItemSchema, zodFormOptions),
    defaultValues: {
      name: item?.name ?? "",
      category: item?.category ?? "PROTECTION",
      unit: item?.unit ?? "",
      packSize: item?.packSize ?? 1,
      packPrice: item?.packPrice ?? "",
      minQuantity: item?.minQuantity ?? "",
      supplierId: item?.supplier?.id ?? "",
      quantity: "",
      expiresOn: "",
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveItemAction(item?.id ?? null, values);
      if (result.ok) onClose();
      else setError(result.error);
    }),
  );
  const number = { inputMode: "numeric", autoComplete: "off" } as const;

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{item ? l.edit : l.add}</DialogTitle>
        <DialogDescription className={item ? "sr-only" : undefined}>{l.addSubtitle}</DialogDescription>
      </DialogHeader>
      <FormError message={error} />
      <FormField
        id={`${uid}-name`}
        label={l.name}
        placeholder={l.namePlaceholder}
        autoComplete="off"
        error={errors.name}
        {...form.register("name")}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-category`}>{l.category}</Label>
          <NativeSelect id={`${uid}-category`} {...form.register("category")}>
            {STOCK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {l.categories[c]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-supplier`}>{l.supplier}</Label>
          <NativeSelect id={`${uid}-supplier`} {...form.register("supplierId")}>
            <option value="">{l.noSupplier}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <FormField
          id={`${uid}-unit`}
          label={l.unit}
          placeholder={l.unitPlaceholder}
          autoComplete="off"
          list={`${uid}-units`}
          error={errors.unit}
          {...form.register("unit")}
        />
        <datalist id={`${uid}-units`}>
          {UNITS.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
        <FormField
          id={`${uid}-pack`}
          label={l.packSize}
          hint={l.packSizeHint}
          error={errors.packSize}
          {...number}
          {...form.register("packSize")}
        />
        {item ? null : (
          <FormField
            id={`${uid}-quantity`}
            label={l.quantityNow}
            placeholder="0"
            error={errors.quantity}
            {...number}
            {...form.register("quantity")}
          />
        )}
        <FormField
          id={`${uid}-min`}
          label={l.minQuantity}
          hint={l.minQuantityHint}
          placeholder="0"
          error={errors.minQuantity}
          {...number}
          {...form.register("minQuantity")}
        />
        {owner ? (
          <FormField
            id={`${uid}-price`}
            label={l.packPrice}
            hint={l.packPriceHint}
            error={errors.packPrice}
            {...number}
            {...form.register("packPrice")}
          />
        ) : null}
        {item ? null : (
          <FormField
            id={`${uid}-expires`}
            type="date"
            label={l.expiry}
            error={errors.expiresOn}
            {...form.register("expiresOn")}
          />
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t.setup.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {l.save}
        </Button>
      </DialogFooter>
    </form>
  );
}
