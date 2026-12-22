"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CalendarX, Check, ChevronRight, Clock, UserRound } from "lucide-react";
import { contactChannelSchema, patientSchema, type FreeSlotDto, type PublicClinicDto } from "@dentalflow/validation";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PersonAvatar } from "@/components/person-avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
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
          <EmptyState icon={CalendarX}>{t.booking.noServices}</EmptyState>
        </Card>
      </Header>
    );
  }

  return (
    <Header clinic={clinic}>
      <Card className="shadow-raised">
        <CardContent className="grid gap-5">
          <div className="flex min-h-8 items-center justify-between text-sm">
            {step > 1 ? (
              <Button variant="ghost" size="sm" className="-ms-2" onClick={() => setStep(step - 1)}>
                <ArrowLeft className="rtl:rotate-180" />
                {t.booking.back}
              </Button>
            ) : null}
            <span className="text-muted-foreground">{t.booking.step(step, STEPS)}</span>
          </div>
          <div className="bg-secondary h-1.5 overflow-hidden rounded-full" aria-hidden>
            <div className="bg-primary h-full transition-all" style={{ width: `${(step / STEPS) * 100}%` }} />
          </div>
          <FormError message={error} />

          {step === 1 ? (
            <Section title={t.booking.chooseService}>
              {clinic.services.map((s) => (
                <Choice
                  key={s.id}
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
                icon={<UserRound className="size-4.5" />}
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
                  icon={<PersonAvatar name={d.displayName} color={d.color} className="size-10" />}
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
              <div className="bg-accent rounded-xl p-4" data-testid="booking-summary">
                <div className="grid gap-1 text-sm">
                  <p className="text-base font-semibold">{service.name}</p>
                  <p className="text-muted-foreground flex items-center gap-2">
                    <Clock className="size-4" />
                    <span className="inline-block first-letter:uppercase">
                      {new Date(slot.startsAt).toLocaleDateString("fr-DZ", {
                        timeZone: clinic.timezone,
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                      })}
                    </span>
                    · {formatTime(slot.startsAt, clinic.timezone)}
                  </p>
                  {slotDentist ? (
                    <p className="text-muted-foreground">{t.booking.with(slotDentist.displayName)}</p>
                  ) : null}
                </div>
              </div>
              <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    id={`${uid}-first`}
                    label={t.patients.firstName}
                    autoComplete="given-name"
                    error={errors.firstName}
                    {...form.register("firstName")}
                  />
                  <FormField
                    id={`${uid}-last`}
                    label={t.patients.lastName}
                    autoComplete="family-name"
                    error={errors.lastName}
                    {...form.register("lastName")}
                  />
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
                <FormField
                  id={`${uid}-email`}
                  type="email"
                  label={`${t.patients.email} (facultatif)`}
                  autoComplete="email"
                  error={errors.email}
                  {...form.register("email")}
                />
                <div className="grid gap-2">
                  <Label htmlFor={`${uid}-channel`}>{t.patients.preferredChannel}</Label>
                  <NativeSelect id={`${uid}-channel`} {...form.register("preferredChannel")}>
                    {contactChannelSchema.options.map((c) => (
                      <option key={c} value={c}>
                        {t.patients.channels[c]}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <Button type="submit" size="lg" disabled={pending}>
                  <Check />
                  {t.booking.confirm}
                </Button>
                <p className="text-muted-foreground text-center text-xs">{t.booking.privacy}</p>
              </form>
            </Section>
          ) : null}
        </CardContent>
      </Card>
    </Header>
  );
}

function Header({ clinic, children }: { clinic: PublicClinicDto; children: React.ReactNode }) {
  return (
    <>
      <div className="text-ink-foreground grid gap-1.5 px-1 pb-2">
        <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{clinic.name}</h1>
        <p className="text-ink-muted">{t.booking.subtitle}</p>
      </div>
      {children}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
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
  icon?: React.ReactNode;
  title: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hover:border-primary/50 hover:bg-accent/60 focus-visible:ring-ring/50 flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-start transition-colors outline-none focus-visible:ring-[3px]"
    >
      {icon ? (
        <span className="bg-accent text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
          {icon}
        </span>
      ) : null}
      <span className="grid flex-1 gap-0.5">
        <span className="font-medium">{title}</span>
        {detail ? <span className="text-muted-foreground text-sm">{detail}</span> : null}
      </span>
      <ChevronRight className="text-muted-foreground size-4 rtl:rotate-180" />
    </button>
  );
}
