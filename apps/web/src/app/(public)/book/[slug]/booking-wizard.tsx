"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CalendarClock, CalendarX, Check, ChevronLeft, UserRound } from "lucide-react";
import {
  contactChannelSchema,
  patientSchema,
  phoneSchema,
  type FreeSlotDto,
  type PublicClinicDto,
} from "@dentalflow/validation";
import type { z } from "zod";
import {
  BAR_BUTTON,
  BookingBar,
  ROW,
  RoundIcon,
  RowContent,
  ServiceIcon,
  WIDE_BUTTON,
} from "@/components/booking/parts";
import { BrushScene, ClockScene, DentistScene } from "@/components/booking/scenes";
import { WhatsappChoice } from "@/components/booking/whatsapp";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PersonAvatar } from "@/components/person-avatar";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { FormError, FormField } from "@/components/form-field";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/dates";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { publicBookAction } from "../../actions";
import { SlotPicker } from "../../slot-picker";

const detailsSchema = patientSchema
  .pick({ firstName: true, lastName: true, phone: true, email: true, preferredChannel: true })
  .extend({ whatsappPhone: phoneSchema.nullable() });
/** WhatsApp has its own switch below the form. */
const CHANNELS = contactChannelSchema.exclude(["WHATSAPP"]).options;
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
    defaultValues: {
      firstName: "",
      lastName: "",
      phone: "",
      email: "",
      preferredChannel: "PHONE",
      whatsappPhone: null,
    },
  });
  const { errors } = form.formState;
  const whatsappOn = useWatch({ control: form.control, name: "whatsappPhone" }) !== null;

  const service = clinic.services.find((s) => s.id === serviceId);
  const slotDentist = clinic.dentists.find((d) => d.id === slot?.dentistId);

  const go = (next: number) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };
  const slotText = (style: "short" | "long") =>
    slot
      ? `${new Date(slot.startsAt).toLocaleDateString("fr-DZ", {
          timeZone: clinic.timezone,
          weekday: style,
          day: "numeric",
          month: style,
        })} à ${formatTime(slot.startsAt, clinic.timezone)}`
      : "";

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
        go(3);
      }
    }),
  );

  if (clinic.services.length === 0 || clinic.dentists.length === 0) {
    return (
      <>
        <BookingBar title={<ClinicTitle name={clinic.name} />} end={<LogoMark className="size-10 rounded-full" />} />
        <div className="bg-card shadow-surface rounded-3xl">
          <EmptyState icon={CalendarX}>{t.booking.noServices}</EmptyState>
        </div>
      </>
    );
  }

  return (
    <>
      <BookingBar
        title={<ClinicTitle name={clinic.name} />}
        step={step}
        steps={STEPS}
        start={
          step > 1 ? (
            <button type="button" className={BAR_BUTTON} aria-label={t.booking.back} onClick={() => go(step - 1)}>
              <ChevronLeft className="size-5 rtl:rotate-180" />
            </button>
          ) : null
        }
        end={<LogoMark className="size-10 rounded-full" />}
      />
      <FormError message={error} />

      {step === 1 ? (
        <Screen scene={<BrushScene />} title={t.booking.chooseService} text={t.booking.subtitle}>
          <div className="grid gap-2.5">
            {clinic.services.map((s) => (
              <Choice
                key={s.id}
                icon={<ServiceIcon service={s} />}
                title={s.name}
                detail={t.setup.services.minutes(s.durationMinutes)}
                onClick={() => {
                  setServiceId(s.id);
                  setSlot(null);
                  go(2);
                }}
              />
            ))}
          </div>
        </Screen>
      ) : null}

      {step === 2 ? (
        <Screen scene={<DentistScene />} title={t.booking.chooseDentist}>
          <div className="grid gap-2.5">
            <Choice
              icon={
                <RoundIcon>
                  <UserRound />
                </RoundIcon>
              }
              title={t.booking.anyDentist}
              detail={t.booking.anyDentistHint}
              onClick={() => {
                setDentistId(null);
                setSlot(null);
                go(3);
              }}
            />
            {clinic.dentists.map((d) => (
              <Choice
                key={d.id}
                icon={<PersonAvatar name={d.displayName} color={d.color} className="size-11 text-sm" />}
                title={d.displayName}
                onClick={() => {
                  setDentistId(d.id);
                  setSlot(null);
                  go(3);
                }}
              />
            ))}
          </div>
        </Screen>
      ) : null}

      {step === 3 && serviceId ? (
        <Screen scene={<ClockScene className="h-28" />} title={t.booking.chooseSlot} text={service?.name}>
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
            }}
          />
          <div className="from-muted via-muted sticky bottom-0 -mx-4 bg-linear-to-t to-transparent px-4 pt-8 pb-4">
            <Button variant="highlight" className={WIDE_BUTTON} disabled={!slot} onClick={() => go(4)}>
              {slot ? `${t.booking.next}, ${slotText("short")}` : t.booking.next}
              <ArrowRight className="size-5 rtl:rotate-180" />
            </Button>
          </div>
        </Screen>
      ) : null}

      {step === 4 && slot && service ? (
        <Screen title={t.booking.yourDetails}>
          <div className="grid gap-2.5" data-testid="booking-summary">
            <Choice
              icon={
                <RoundIcon>
                  <CalendarClock />
                </RoundIcon>
              }
              title={<span className="inline-block first-letter:uppercase">{slotText("long")}</span>}
              detail={slotDentist ? t.booking.with(slotDentist.displayName) : undefined}
              onClick={() => go(3)}
            />
            <Choice
              icon={<ServiceIcon service={service} />}
              title={service.name}
              detail={t.setup.services.minutes(service.durationMinutes)}
              onClick={() => go(1)}
            />
          </div>
          <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5">
            <div className="bg-card shadow-surface grid gap-4 rounded-3xl p-5">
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
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {t.patients.channels[c]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            {clinic.whatsapp ? (
              <WhatsappChoice
                on={whatsappOn}
                // Most people use the same number for both.
                onChange={(on) => form.setValue("whatsappPhone", on ? form.getValues("phone") : null)}
              >
                <FormField
                  id={`${uid}-whatsapp`}
                  type="tel"
                  inputMode="tel"
                  label={t.booking.whatsapp.number}
                  error={errors.whatsappPhone}
                  {...form.register("whatsappPhone")}
                />
              </WhatsappChoice>
            ) : null}
            <div className="grid gap-3">
              <Button type="submit" variant="highlight" className={WIDE_BUTTON} disabled={pending}>
                {t.booking.confirm}
                <Check className="size-5" />
              </Button>
              <p className="text-muted-foreground text-center text-xs text-balance">{t.booking.privacy}</p>
            </div>
          </form>
        </Screen>
      ) : null}
    </>
  );
}

function ClinicTitle({ name }: { name: string }) {
  return <h1 className="line-clamp-2 leading-snug font-semibold text-balance">{name}</h1>;
}

/** One question per screen: a picture, the question, then the answers. */
function Screen({
  scene,
  title,
  text,
  children,
}: {
  scene?: React.ReactNode;
  title: string;
  text?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-6">
      <div className="grid gap-2 text-center">
        {scene}
        <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">{title}</h2>
        {text ? <p className="text-muted-foreground">{text}</p> : null}
      </div>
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
  title: React.ReactNode;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        ROW,
        "hover:shadow-raised focus-visible:ring-ring/50 transition-shadow outline-none focus-visible:ring-[3px]",
      )}
    >
      <RowContent icon={icon} label={title} value={detail} />
    </button>
  );
}
