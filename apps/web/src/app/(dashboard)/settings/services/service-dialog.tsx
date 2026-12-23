"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SERVICE_ICONS, createServiceSchema, type ServiceDto } from "@dentalflow/validation";
import type { z } from "zod";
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
import { FormError, FormField } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { IconPicker } from "./icon-picker";
import { saveServiceAction } from "./actions";

type ServiceInput = z.input<typeof createServiceSchema>;
type ServiceValues = z.output<typeof createServiceSchema>;

export function ServiceDialog({ service, trigger }: { service?: ServiceDto; trigger: ReactNode }) {
  // Unique ids: a closed dialog can stay mounted in a hidden earlier page.
  const uid = useId();
  const upgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const defaults: ServiceInput = {
    name: service?.name ?? "",
    durationMinutes: service?.durationMinutes ?? 30,
    bufferMinutes: service?.bufferMinutes ?? 0,
    price: service?.price ?? "",
    icon: SERVICE_ICONS.find((key) => key === service?.icon) ?? null,
  };
  const form = useForm<ServiceInput, unknown, ServiceValues>({
    resolver: zodResolver(createServiceSchema, zodFormOptions),
    defaultValues: defaults,
  });
  const { errors } = form.formState;
  const [name, icon] = useWatch({ control: form.control, name: ["name", "icon"] });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveServiceAction(service?.id ?? null, values);
      if (result.ok) {
        setOpen(false);
        if (!service) form.reset(defaults);
      } else setError(result.error);
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && upgrade.blocked()) return;
        setOpen(next);
        setError(undefined);
        if (next) form.reset(defaults);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-dvh overflow-y-auto">
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{service ? t.setup.services.edit : t.setup.services.add}</DialogTitle>
            <DialogDescription>{t.setup.services.subtitle}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <FormField
            id={`${uid}-name`}
            label={t.setup.services.name}
            placeholder={t.setup.services.namePlaceholder}
            error={errors.name}
            {...form.register("name")}
          />
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField
              id={`${uid}-duration`}
              type="number"
              min={5}
              step={5}
              label={t.setup.services.duration}
              error={errors.durationMinutes}
              {...form.register("durationMinutes")}
            />
            <FormField
              id={`${uid}-buffer`}
              type="number"
              min={0}
              step={5}
              label={t.setup.services.buffer}
              hint={t.setup.services.bufferHint}
              error={errors.bufferMinutes}
              {...form.register("bufferMinutes")}
            />
          </div>
          <FormField
            id={`${uid}-price`}
            type="number"
            inputMode="numeric"
            min={0}
            step={100}
            label={t.setup.services.price}
            hint={t.setup.services.priceHint}
            error={errors.price}
            {...form.register("price")}
          />
          <IconPicker name={name} value={icon ?? null} onChange={(next) => form.setValue("icon", next)} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t.setup.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {t.setup.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
