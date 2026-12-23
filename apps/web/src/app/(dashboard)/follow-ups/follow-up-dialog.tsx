"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  addDays,
  createFollowUpSchema,
  type CreateFollowUpInput,
  type CreateFollowUpValues,
  type DentistDto,
  type MemberDto,
  type ServiceDto,
} from "@dentalflow/validation";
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
import { NativeSelect } from "@/components/native-select";
import { FormError, FormField } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { zodFormOptions } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { createFollowUpAction } from "./actions";

/** "Create follow-up" on the patient profile. */
export function FollowUpDialog({
  patient,
  today,
  dentists,
  services,
  members,
  defaultDentistId,
  trigger,
}: {
  patient: { id: string; firstName: string; lastName: string };
  /** Clinic-local "YYYY-MM-DD". */
  today: string;
  dentists: DentistDto[];
  services: ServiceDto[];
  members: MemberDto[];
  /** The logged-in dentist, if any. */
  defaultDentistId?: string;
  trigger: ReactNode;
}) {
  const uid = useId();
  const upgrade = useUpgrade();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const defaults: CreateFollowUpInput = {
    patientId: patient.id,
    kind: "APPOINTMENT",
    reason: "",
    dueFrom: addDays(today, 30),
    dueTo: "",
    dentistId: defaultDentistId ?? "",
    serviceId: "",
    assignedToId: "",
  };
  const form = useForm<CreateFollowUpInput, unknown, CreateFollowUpValues>({
    resolver: zodResolver(createFollowUpSchema, zodFormOptions),
    defaultValues: defaults,
  });
  const { errors } = form.formState;
  const kind = useWatch({ control: form.control, name: "kind" });

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await createFollowUpAction(values);
      if (!result.ok) return setError(result.error);
      setOpen(false);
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
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t.followUps.createTitle}</DialogTitle>
            <DialogDescription>
              {t.followUps.createSubtitle(`${patient.firstName} ${patient.lastName}`)}
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">{t.followUps.kind}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["APPOINTMENT", "REMINDER"] as const).map((value) => (
                <label
                  key={value}
                  className={cn(
                    "has-focus-visible:ring-ring/50 flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 has-focus-visible:ring-[3px] text-sm",
                    kind === value && "border-primary bg-primary/5",
                  )}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <input type="radio" className="accent-primary" value={value} {...form.register("kind")} />
                    {t.followUps.kinds[value]}
                  </span>
                  <span className="text-muted-foreground text-xs">{t.followUps.kindHints[value]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormField
            id={`${uid}-reason`}
            label={t.followUps.reason}
            placeholder={t.followUps.reasonPlaceholder}
            autoComplete="off"
            error={errors.reason}
            {...form.register("reason")}
          />
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField
              id={`${uid}-due-from`}
              type="date"
              label={t.followUps.dueFrom}
              error={errors.dueFrom}
              {...form.register("dueFrom")}
            />
            <FormField
              id={`${uid}-due-to`}
              type="date"
              label={t.followUps.dueTo}
              hint={t.followUps.dueToHint}
              error={errors.dueTo}
              {...form.register("dueTo")}
            />
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-service`}>{t.followUps.service}</Label>
              <NativeSelect id={`${uid}-service`} {...form.register("serviceId")}>
                <option value="">{t.followUps.none}</option>
                {services
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-dentist`}>{t.followUps.dentist}</Label>
              <NativeSelect id={`${uid}-dentist`} {...form.register("dentistId")}>
                <option value="">{t.followUps.none}</option>
                {dentists
                  .filter((d) => d.active)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.displayName}
                    </option>
                  ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor={`${uid}-assignee`}>{t.followUps.assignedTo}</Label>
              <NativeSelect id={`${uid}-assignee`} {...form.register("assignedToId")}>
                <option value="">{t.followUps.nobody}</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} · {t.roles[m.role]}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t.setup.cancel}
            </Button>
            <Button type="submit" disabled={pending}>
              {t.followUps.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
