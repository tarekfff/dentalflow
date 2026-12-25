"use client";

import { useEffect, useId, useState, useTransition, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserRoundCheck } from "lucide-react";
import {
  createLeadSchema,
  LEAD_SOURCES,
  type CreateLeadInput,
  type CreateLeadValues,
  type LeadDto,
  type PatientDto,
  type ServiceDto,
} from "@dentalflow/validation";
import { SOURCE_ICONS } from "@/components/crm/sources";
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
import { Textarea } from "@/components/ui/textarea";
import { zodFormOptions } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { searchPatientsAction } from "../appointments/actions";
import { saveLeadAction } from "./actions";

const l = t.crm;

type Known = Pick<PatientDto, "id" | "firstName" | "lastName" | "phone">;

/** Writes down a new request, or changes one. */
export function LeadDialog({
  lead,
  patient,
  services,
  trigger,
  open: controlled,
  onOpenChange,
}: {
  lead?: LeadDto;
  /** The request comes from someone who already has a record. */
  patient?: Known;
  services: ServiceDto[];
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const upgrade = useUpgrade();
  const [inner, setInner] = useState(false);
  const open = controlled ?? inner;
  const setOpen = (next: boolean) => {
    if (next && upgrade.blocked()) return;
    setInner(next);
    onOpenChange?.(next);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <LeadForm lead={lead} patient={patient} services={services} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function LeadForm({
  lead,
  patient,
  services,
  onClose,
}: {
  lead?: LeadDto;
  patient?: Known;
  services: ServiceDto[];
  onClose: () => void;
}) {
  const uid = useId();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [linked, setLinked] = useState<Known | null>(patient ?? null);
  const from = lead ?? patient;
  const form = useForm<CreateLeadInput, unknown, CreateLeadValues>({
    resolver: zodResolver(createLeadSchema, zodFormOptions),
    defaultValues: {
      firstName: from?.firstName ?? "",
      lastName: from?.lastName ?? "",
      phone: from?.phone ?? "",
      source: lead?.source ?? "PHONE",
      serviceId: lead?.service?.id ?? "",
      note: lead?.note ?? "",
      nextActionOn: lead?.nextActionOn ?? "",
    },
  });
  const { errors } = form.formState;
  const [source, phone] = useWatch({ control: form.control, name: ["source", "phone"] });
  // A record is linked while the request is written down; later it comes with the visit.
  const matches = useKnownPatients(lead || linked ? "" : phone);

  const link = (p: Known) => {
    setLinked(p);
    form.setValue("firstName", p.firstName);
    form.setValue("lastName", p.lastName);
    form.setValue("phone", p.phone);
    form.clearErrors();
  };

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await saveLeadAction(lead?.id ?? null, lead ? values : { ...values, patientId: linked?.id });
      if (result.ok) onClose();
      else setError(result.error);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{lead ? l.edit : l.add}</DialogTitle>
        <DialogDescription className={lead ? "sr-only" : undefined}>{l.addSubtitle}</DialogDescription>
      </DialogHeader>
      <FormError message={error} />

      <div className="grid gap-2">
        <FormField
          id={`${uid}-phone`}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          label={l.phone}
          hint={t.patients.phoneHint}
          error={errors.phone}
          {...form.register("phone")}
        />
        {linked ? (
          <p className="bg-accent text-accent-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <UserRoundCheck aria-hidden className="text-primary size-4 shrink-0" />
            <span className="min-w-0 flex-1">{l.linked(`${linked.firstName} ${linked.lastName}`)}</span>
            {patient ? null : (
              <Button type="button" variant="ghost" size="xs" onClick={() => setLinked(null)}>
                {l.unlink}
              </Button>
            )}
          </p>
        ) : null}
        {matches.map((p) => (
          <p key={p.id} className="bg-accent text-accent-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <UserRoundCheck aria-hidden className="text-primary size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              {l.known} : <span className="font-medium">{`${p.firstName} ${p.lastName}`}</span>
            </span>
            <Button type="button" variant="outline" size="xs" onClick={() => link(p)}>
              {l.useRecord}
            </Button>
          </p>
        ))}
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          id={`${uid}-first`}
          autoComplete="off"
          label={l.firstName}
          error={errors.firstName}
          {...form.register("firstName")}
        />
        <FormField
          id={`${uid}-last`}
          autoComplete="off"
          label={l.lastName}
          error={errors.lastName}
          {...form.register("lastName")}
        />
      </div>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">{l.source}</legend>
        <div className="flex flex-wrap gap-2">
          {LEAD_SOURCES.map((value) => {
            const Icon = SOURCE_ICONS[value];
            return (
              <label
                key={value}
                className={cn(
                  "has-focus-visible:ring-ring/50 flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm has-focus-visible:ring-[3px]",
                  source === value ? "border-primary bg-primary/8 text-primary font-medium" : "hover:bg-accent",
                )}
              >
                <input type="radio" className="sr-only" value={value} {...form.register("source")} />
                <Icon aria-hidden className="size-4" />
                {l.sources[value]}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-service`}>{l.service}</Label>
          <NativeSelect id={`${uid}-service`} {...form.register("serviceId")}>
            <option value="">{l.noService}</option>
            {services
              .filter((s) => s.active || s.id === lead?.service?.id)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </NativeSelect>
        </div>
        <FormField
          id={`${uid}-next`}
          type="date"
          label={l.nextCall}
          error={errors.nextActionOn}
          {...form.register("nextActionOn")}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${uid}-note`}>{l.note}</Label>
        <Textarea id={`${uid}-note`} rows={2} placeholder={l.notePlaceholder} {...form.register("note")} />
        <p className="text-muted-foreground text-sm">{l.noteHint}</p>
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

/** Patients with this phone number, once it is typed in full. Families share one. */
function useKnownPatients(phone: string): PatientDto[] {
  const [found, setFound] = useState<{ phone: string; patients: PatientDto[] }>({ phone: "", patients: [] });
  const complete = phone.replace(/\D/g, "").length >= 9;
  useEffect(() => {
    if (!complete) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const patients = await searchPatientsAction(phone);
      if (!cancelled) setFound({ phone, patients: patients.slice(0, 3) });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [phone, complete]);
  return complete && found.phone === phone ? found.patients : [];
}
