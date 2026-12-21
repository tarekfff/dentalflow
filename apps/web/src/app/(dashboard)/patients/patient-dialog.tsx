"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  contactChannelSchema,
  formatPhone,
  patientSchema,
  type PatientDto,
  type PatientInput,
  type PatientValues,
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
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField } from "@/components/form-field";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { savePatientAction } from "./actions";

const selectClass =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** Creates a patient (then opens the profile) or edits one. */
export function PatientDialog({ patient, trigger }: { patient?: PatientDto; trigger: ReactNode }) {
  const router = useRouter();
  // Unique ids: a closed dialog can stay mounted in a hidden earlier page.
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const defaults: PatientInput = {
    firstName: patient?.firstName ?? "",
    lastName: patient?.lastName ?? "",
    phone: patient ? formatPhone(patient.phone) : "",
    email: patient?.email ?? "",
    dateOfBirth: patient?.dateOfBirth ?? "",
    preferredChannel: patient?.preferredChannel ?? "PHONE",
    notes: patient?.notes ?? "",
  };
  const form = useForm<PatientInput, unknown, PatientValues>({
    resolver: zodResolver(patientSchema, zodFormOptions),
    defaultValues: defaults,
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await savePatientAction(patient?.id ?? null, values);
      if (!result.id) return setError(result.error);
      setOpen(false);
      if (!patient) router.push(`/patients/${result.id}`);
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
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{patient ? t.patients.edit : t.patients.add}</DialogTitle>
            <DialogDescription>{t.patients.notesHint}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id={`${uid}-first-name`}
              label={t.patients.firstName}
              autoComplete="off"
              error={errors.firstName}
              {...form.register("firstName")}
            />
            <FormField
              id={`${uid}-last-name`}
              label={t.patients.lastName}
              autoComplete="off"
              error={errors.lastName}
              {...form.register("lastName")}
            />
            <FormField
              id={`${uid}-phone`}
              type="tel"
              label={t.patients.phone}
              hint={t.patients.phoneHint}
              autoComplete="off"
              error={errors.phone}
              {...form.register("phone")}
            />
            <FormField
              id={`${uid}-email`}
              type="email"
              label={t.patients.email}
              autoComplete="off"
              error={errors.email}
              {...form.register("email")}
            />
            <FormField
              id={`${uid}-dob`}
              type="date"
              label={t.patients.dateOfBirth}
              error={errors.dateOfBirth}
              {...form.register("dateOfBirth")}
            />
            <div className="grid content-start gap-2">
              <Label htmlFor={`${uid}-channel`}>{t.patients.preferredChannel}</Label>
              <select id={`${uid}-channel`} className={selectClass} {...form.register("preferredChannel")}>
                {contactChannelSchema.options.map((c) => (
                  <option key={c} value={c}>
                    {t.patients.channels[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-notes`}>{t.patients.notes}</Label>
            <Textarea id={`${uid}-notes`} rows={3} {...form.register("notes")} />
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
