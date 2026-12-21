"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Check, ChevronRight, Clock, Stethoscope, UserRound } from "lucide-react";
import {
  contactChannelSchema,
  patientSchema,
  type FreeSlotDto,
  type PublicClinicDto,
} from "@dentalflow/validation";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { FormError, FormField } from "@/components/form-field";
import { formatTime } from "@/lib/dates";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { publicBookAction } from "../../actions";
import { SlotPicker } from "../../slot-picker";

const detailsSchema = patientSchema.pick({
  firstName: true,
  lastName: true,
  phone: true,
  email: true,
  preferredChannel: true,
});
type DetailsInput = z.input<typeof detailsSchema>;
type DetailsValues = z.output<typeof detailsSchema>;

const STEPS = 4;
const selectClass =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** Service, dentist, slot, details; then the manage page is the confirmation. */
export function BookingWizard({ clinic, today }: { clinic: PublicClinicDto; today: string }) {
  const router = useRouter();
  const uid = useId();
  const [step, setStep] = useState(1);
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [dentistId, setDentistId] = useState<string | null>(null);
  const [slot, setSlot] = useState<FreeSlotDto | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = useForm<DetailsInput, unknown, DetailsValues>({
    resolver: zodResolver(detailsSchema, zodFormOptions),
    defaultValues: { firstName: "", lastName: "", phone: "", email: "", preferredChannel: "PHONE" },
  });
  const { errors } = form.formState;

  const service = clinic.services.find((s) => s.id === serviceId);
  const slotDentist = clinic.dentists.find((d) => d.id === slot?.dentistId);

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      if (!slot || !serviceId) return;
      setError(undefined);
      const result = await publicBookAction(clinic.slug, {
        ...values,
        serviceId,
        dentistId: slot.dentistId,
        startsAt: slot.startsAt,
      });
      if (result.token) return router.push(`/rdv/${result.token}?new=1`);
      setError(result.error);
      if (result.error === t.booking.slotTaken) {
        setSlot(null);
        setStep(3);
      }
    }),
  );

  if (clinic.services.length === 0 || clinic.dentists.length === 0) {
    return (
      <Header clinic={clinic}>
        <Card>
          <CardContent className="text-muted-foreground py-8 text-center text-sm">{t.booking.noServices}</CardContent>
        </Card>
      </Header>
    );
  }

  return (
    <Header clinic={clinic}>
      <div className="flex items-center justify-between text-sm">
        {step > 1 ? (
          <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setStep(step - 1)}>
            <ArrowLeft />
            {t.booking.back}
          </Button>
        ) : (
          <span />
        )}
        <span className="text-muted-foreground">{t.booking.step(step, STEPS)}</span>
      </div>
      <div className="bg-border h-1 overflow-hidden rounded-full" aria-hidden>
        <div className="bg-primary h-full transition-all" style={{ width: `${(step / STEPS) * 100}%` }} />
      </div>
      <FormError message={error} />

      {step === 1 ? (
        <Section title={t.booking.chooseService}>
          {clinic.services.map((s) => (
            <Choice
              key={s.id}
              icon={<Stethoscope className="size-4" />}
              title={s.name}
              detail={t.setup.services.minutes(s.durationMinutes)}
              onClick={() => {
                setServiceId(s.id);
                setSlot(null);
                setStep(2);
              }}
            />
          ))}
        </Section>
      ) : null}

      {step === 2 ? (
        <Section title={t.booking.chooseDentist}>
          <Choice
            icon={<UserRound className="size-4" />}
            title={t.booking.anyDentist}
            detail={t.booking.anyDentistHint}
            onClick={() => {
              setDentistId(null);
              setSlot(null);
              setStep(3);
            }}
          />
          {clinic.dentists.map((d) => (
            <Choice
              key={d.id}
              icon={<span className="size-3 rounded-full" style={{ backgroundColor: d.color }} />}
              title={d.displayName}
              onClick={() => {
                setDentistId(d.id);
                setSlot(null);
                setStep(3);
              }}
            />
          ))}
        </Section>
      ) : null}

      {step === 3 && serviceId ? (
        <Section title={t.booking.chooseSlot}>
          <SlotPicker
            slug={clinic.slug}
            serviceId={serviceId}
            dentistId={dentistId}
            today={today}
            timeZone={clinic.timezone}
            selected={slot}
            onSelect={(next) => {
              setSlot(next);
              setError(undefined);
              setStep(4);
            }}
          />
        </Section>
      ) : null}

      {step === 4 && slot && service ? (
        <Section title={t.booking.yourDetails}>
          <Card className="gap-1 py-4" data-testid="booking-summary">
            <CardContent className="grid gap-1 text-sm">
              <p className="font-medium">{service.name}</p>
              <p className="text-muted-foreground flex items-center gap-2">
                <Clock className="size-4" />
                <span className="capitalize">
                  {new Date(slot.startsAt).toLocaleDateString("fr-DZ", {
                    timeZone: clinic.timezone,
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </span>
                · {formatTime(slot.startsAt, clinic.timezone)}
              </p>
              {slotDentist ? <p className="text-muted-foreground">{t.booking.with(slotDentist.displayName)}</p> : null}
            </CardContent>
          </Card>
          <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <FormField id={`${uid}-first`} label={t.patients.firstName} autoComplete="given-name" error={errors.firstName} {...form.register("firstName")} />
              <FormField id={`${uid}-last`} label={t.patients.lastName} autoComplete="family-name" error={errors.lastName} {...form.register("lastName")} />
            </div>
            <FormField
              id={`${uid}-phone`}
              type="tel"
              inputMode="tel"
              label={t.patients.phone}
              hint={t.patients.phoneHint}
              autoComplete="tel"
              error={errors.phone}
              {...form.register("phone")}
            />
            <FormField id={`${uid}-email`} type="email" label={`${t.patients.email} (facultatif)`} autoComplete="email" error={errors.email} {...form.register("email")} />
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-channel`}>{t.patients.preferredChannel}</Label>
              <select id={`${uid}-channel`} className={selectClass} {...form.register("preferredChannel")}>
                {contactChannelSchema.options.map((c) => (
                  <option key={c} value={c}>
                    {t.patients.channels[c]}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg" disabled={pending}>
              <Check />
              {t.booking.confirm}
            </Button>
            <p className="text-muted-foreground text-center text-xs">{t.booking.privacy}</p>
          </form>
        </Section>
      ) : null}
    </Header>
  );
}

function Header({ clinic, children }: { clinic: PublicClinicDto; children: React.ReactNode }) {
  return (
    <>
      <div className="grid gap-1 pt-2">
        <h1 className="text-xl font-semibold tracking-tight">{clinic.name}</h1>
        <p className="text-muted-foreground text-sm">{t.booking.subtitle}</p>
      </div>
      {children}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Choice({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-background hover:bg-accent flex w-full items-center gap-3 rounded-lg border p-4 text-left"
    >
      <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-full">{icon}</span>
      <span className="grid flex-1 gap-0.5">
        <span className="font-medium">{title}</span>
        {detail ? <span className="text-muted-foreground text-sm">{detail}</span> : null}
      </span>
      <ChevronRight className="text-muted-foreground size-4" />
    </button>
  );
}
