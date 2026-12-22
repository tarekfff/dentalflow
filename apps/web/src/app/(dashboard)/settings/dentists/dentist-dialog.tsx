"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createDentistSchema,
  DENTIST_COLORS,
  type DentistDto,
  type MemberDto,
} from "@dentalflow/validation";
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
import { Label } from "@/components/ui/label";
import { FormError, FormField } from "@/components/form-field";
import { zodFormOptions } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { saveDentistAction } from "./actions";

type DentistValues = z.input<typeof createDentistSchema>;

export function DentistDialog({
  dentist,
  members,
  trigger,
}: {
  dentist?: DentistDto;
  /** Members who can be linked (not linked to another profile yet). */
  members: Pick<MemberDto, "userId" | "name">[];
  trigger: ReactNode;
}) {
  // Unique ids: a closed dialog can stay mounted in a hidden earlier page.
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const defaults: DentistValues = {
    displayName: dentist?.displayName ?? "",
    color: dentist?.color ?? DENTIST_COLORS[0],
    userId: dentist?.userId ?? null,
  };
  const form = useForm<DentistValues>({
    resolver: zodResolver(createDentistSchema, zodFormOptions),
    defaultValues: defaults,
  });
  const { errors } = form.formState;
  const color = useWatch({ control: form.control, name: "color" });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveDentistAction(dentist?.id ?? null, {
        ...values,
        userId: values.userId || null,
      });
      if (result.ok) {
        setOpen(false);
        if (!dentist) form.reset(defaults);
      } else setError(result.error);
    }),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(undefined);
        if (next) form.reset(defaults);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{dentist ? t.setup.dentists.edit : t.setup.dentists.add}</DialogTitle>
            <DialogDescription>{t.setup.dentists.subtitle}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <FormField
            id={`${uid}-name`}
            label={t.setup.dentists.displayName}
            placeholder={t.setup.dentists.displayNamePlaceholder}
            error={errors.displayName}
            {...form.register("displayName")}
          />
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">{t.setup.dentists.color}</legend>
            <div className="flex flex-wrap gap-2">
              {DENTIST_COLORS.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input
                    type="radio"
                    value={c}
                    className="peer sr-only"
                    aria-label={c}
                    {...form.register("color")}
                  />
                  <span
                    className={cn(
                      "block size-8 rounded-full border-2 border-transparent ring-offset-2 peer-focus-visible:ring-2",
                      color === c && "ring-ring ring-2",
                    )}
                    style={{ backgroundColor: c }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-member`}>{t.setup.dentists.member}</Label>
            <select
              id={`${uid}-member`}
              className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
              {...form.register("userId")}
            >
              <option value="">{t.setup.dentists.noMember}</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            <p className="text-muted-foreground text-sm">{t.setup.dentists.memberHint}</p>
          </div>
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
