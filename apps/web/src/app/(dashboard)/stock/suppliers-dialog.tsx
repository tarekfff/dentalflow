"use client";

import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2, Truck } from "lucide-react";
import {
  formatPhone,
  supplierSchema,
  type SupplierDto,
  type SupplierInput,
  type SupplierValues,
} from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { saveSupplierAction } from "./actions";

const l = t.stock;

export function SuppliersDialog({ suppliers }: { suppliers: SupplierDto[] }) {
  const upgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  /** null: the list. "new": an empty form. */
  const [editing, setEditing] = useState<SupplierDto | "new" | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && upgrade.blocked()) return;
        setOpen(next);
        setEditing(null);
        setError(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Truck />
          {l.suppliers}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{l.suppliers}</DialogTitle>
          <DialogDescription>{l.suppliersSubtitle}</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        {editing ? (
          <SupplierForm
            key={editing === "new" ? "new" : editing.id}
            supplier={editing === "new" ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        ) : (
          <>
            {suppliers.length === 0 ? (
              <p className="text-muted-foreground text-sm">{l.suppliersEmpty}</p>
            ) : (
              <ul className="divide-y text-sm">
                {suppliers.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 py-2.5">
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="text-muted-foreground truncate text-xs tabular-nums">
                        {[s.phone && formatPhone(s.phone), s.email].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={l.supplierEdit(s.name)}
                      onClick={() => setEditing(s)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={l.supplierRemove(s.name)}
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () =>
                          setError((await saveSupplierAction(s.id, { archived: true })).error),
                        )
                      }
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Button className="w-fit" onClick={() => setEditing("new")}>
              <Plus />
              {l.supplierAdd}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SupplierForm({ supplier, onClose }: { supplier?: SupplierDto; onClose: () => void }) {
  const uid = useId();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<SupplierInput, unknown, SupplierValues>({
    resolver: zodResolver(supplierSchema, zodFormOptions),
    defaultValues: { name: supplier?.name ?? "", phone: supplier?.phone ?? "", email: supplier?.email ?? "" },
  });
  const { errors } = form.formState;
  return (
    <form
      method="post"
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit((values) =>
        startTransition(async () => {
          const result = await saveSupplierAction(supplier?.id ?? null, values);
          if (result.ok) onClose();
          else setError(result.error);
        }),
      )}
    >
      <FormError message={error} />
      <FormField
        id={`${uid}-name`}
        label={l.supplierName}
        autoComplete="off"
        error={errors.name}
        {...form.register("name")}
      />
      <FormField
        id={`${uid}-phone`}
        type="tel"
        label={l.supplierPhone}
        hint={t.patients.phoneHint}
        autoComplete="off"
        error={errors.phone}
        {...form.register("phone")}
      />
      <FormField
        id={`${uid}-email`}
        type="email"
        label={`${t.patients.email} (facultatif)`}
        autoComplete="off"
        error={errors.email}
        {...form.register("email")}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          {t.setup.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {l.supplierSave}
        </Button>
      </div>
    </form>
  );
}
