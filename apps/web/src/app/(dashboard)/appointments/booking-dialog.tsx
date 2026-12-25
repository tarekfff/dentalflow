"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { formatPhone, type DentistDto, type PatientDto, type ServiceDto } from "@dentalflow/validation";
import { CalendarX2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { FormError, FormField } from "@/components/form-field";
import { formatDay, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { bookLeadAction } from "../crm/actions";
import { createAppointmentAction, freeSlotsAction, searchPatientsAction, type FreeSlots } from "./actions";
import type { BookingDraft } from "./calendar-types";

export function BookingDialog({
  draft,
  onClose,
  dentists,
  services,
  timeZone,
  initialPatient,
  followUp,
  lead,
}: {
  draft: BookingDraft | null;
  onClose: () => void;
  dentists: DentistDto[];
  services: ServiceDto[];
  timeZone: string;
  initialPatient?: Pick<PatientDto, "id" | "firstName" | "lastName" | "phone">;
  /** Booking from a follow-up: links the new visit to the task. */
  followUp?: { id: string; reason: string; serviceId?: string | null };
  /** Booking from a request (CRM): someone who may not have a patient record yet. */
  lead?: { id: string; firstName: string; lastName: string | null; phone: string; serviceId?: string | null };
}) {
  const uid = useId();
  const activeDentists = dentists.filter((d) => d.active);
  const activeServices = services.filter((s) => s.active);

  const [patient, setPatient] = useState<{ firstName: string; lastName: string; phone: string; id?: string } | null>(
    initialPatient ?? (lead ? { ...lead, id: undefined, lastName: lead.lastName ?? "" } : null),
  );
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientDto[]>([]);
  const [serviceId, setServiceId] = useState(
    activeServices.find((s) => s.id === (followUp ?? lead)?.serviceId)?.id ?? activeServices[0]?.id ?? "",
  );
  const [dentistId, setDentistId] = useState(draft?.dentistId ?? activeDentists[0]?.id ?? "");
  const [date, setDate] = useState(draft?.date ?? "");
  const [startsAt, setStartsAt] = useState(draft?.startsAt ?? "");
  const [slots, setSlots] = useState<FreeSlots | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Patient search (debounced).
  useEffect(() => {
    if (patient) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const items = await searchPatientsAction(query);
      if (!cancelled) setResults(items);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, patient]);

  // Free slots for the chosen service, dentist and date.
  useEffect(() => {
    if (!serviceId || !dentistId || !date) return;
    let cancelled = false;
    freeSlotsAction({ serviceId, dentistId, date }).then((free) => {
      if (cancelled) return;
      setSlots(free);
      setStartsAt((current) =>
        free.slots.some((s) => s.startsAt === current) ? current : (free.slots[0]?.startsAt ?? ""),
      );
    });
    return () => {
      cancelled = true;
      setSlots(null);
    };
  }, [serviceId, dentistId, date]);

  const submit = () => {
    if (!patient || !startsAt) return;
    startTransition(async () => {
      const visit = { dentistId, serviceId, startsAt, notes: notes || undefined };
      const result = lead
        ? await bookLeadAction(lead.id, { ...visit, lastName: patient.lastName })
        : await createAppointmentAction({ ...visit, patientId: patient.id, followUpTaskId: followUp?.id });
      if (result.ok) onClose();
      else {
        setError(result.error);
        // The slot list may have changed: reload it.
        setSlots(await freeSlotsAction({ serviceId, dentistId, date }));
      }
    });
  };

  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.calendar.bookTitle}</DialogTitle>
          <DialogDescription>
            {followUp
              ? t.calendar.fromFollowUp(followUp.reason)
              : lead
                ? t.crm.bookFrom(lead.firstName)
                : t.calendar.bookSubtitle}
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <FormError message={error} />

          {lead && patient && !lead.lastName ? (
            <FormField
              id={`${uid}-last-name`}
              label={t.crm.bookLastName}
              hint={t.crm.bookLastNameHint}
              autoComplete="off"
              required
              maxLength={80}
              value={patient.lastName}
              onChange={(e) => setPatient({ ...patient, lastName: e.target.value })}
            />
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-patient`}>{t.calendar.patient}</Label>
            {patient ? (
              <div
                className="flex min-h-11 items-center justify-between rounded-lg border py-1.5 ps-3 pe-1.5 text-sm"
                data-testid="booking-patient"
              >
                <span>
                  <span className="font-medium">
                    {patient.firstName} {patient.lastName}
                  </span>{" "}
                  <span className="text-muted-foreground tabular-nums">{formatPhone(patient.phone)}</span>
                </span>
                {lead ? null : (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setPatient(null)}>
                    {t.calendar.changePatient}
                  </Button>
                )}
              </div>
            ) : (
              <>
                <Input
                  id={`${uid}-patient`}
                  value={query}
                  autoComplete="off"
                  placeholder={t.calendar.searchPatient}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <ul
                  className="max-h-40 overflow-y-auto rounded-lg border text-sm"
                  role="listbox"
                  aria-label={t.calendar.patient}
                >
                  {results.length === 0 ? (
                    <li className="text-muted-foreground px-3 py-2">{t.calendar.noPatient}</li>
                  ) : (
                    results.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={false}
                          className="hover:bg-accent flex w-full justify-between px-3 py-2 text-start"
                          onClick={() => setPatient(p)}
                        >
                          <span>
                            {p.lastName.toUpperCase()} {p.firstName}
                          </span>
                          <span className="text-muted-foreground tabular-nums">{formatPhone(p.phone)}</span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-service`}>{t.calendar.service}</Label>
              <NativeSelect id={`${uid}-service`} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({t.setup.services.minutes(s.durationMinutes)})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-dentist`}>{t.calendar.dentist}</Label>
              <NativeSelect id={`${uid}-dentist`} value={dentistId} onChange={(e) => setDentistId(e.target.value)}>
                {activeDentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.displayName}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-date`}>{t.calendar.date}</Label>
              <Input id={`${uid}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">{t.calendar.time}</legend>
            {slots === null ? (
              <p className="text-muted-foreground text-sm">{t.calendar.loadingSlots}</p>
            ) : slots.slots.length === 0 ? (
              <NoSlots
                empty={slots.empty}
                dentist={activeDentists.find((d) => d.id === dentistId)?.displayName ?? ""}
                date={date}
                onPickDay={setDate}
              />
            ) : (
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto" data-testid="free-slots">
                {slots.slots.map((slot) => (
                  <button
                    key={slot.startsAt}
                    type="button"
                    aria-pressed={slot.startsAt === startsAt}
                    onClick={() => setStartsAt(slot.startsAt)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm font-medium tabular-nums",
                      slot.startsAt === startsAt
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover:bg-accent",
                    )}
                  >
                    {formatTime(slot.startsAt, timeZone)}
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          <div className="grid gap-2">
            <Label htmlFor={`${uid}-notes`}>{t.calendar.notes}</Label>
            <Textarea id={`${uid}-notes`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t.setup.cancel}
            </Button>
            <Button type="submit" disabled={pending || !patient?.lastName.trim() || !startsAt || !slots?.slots.length}>
              {t.calendar.confirmBooking}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Says why the day has no free time, and what to do about it. */
function NoSlots({
  empty,
  dentist,
  date,
  onPickDay,
}: {
  empty: FreeSlots["empty"];
  dentist: string;
  date: string;
  onPickDay: (date: string) => void;
}) {
  const reason = empty?.reason ?? "full";
  const { hoursHref, nextDay } = empty ?? {};
  const weekday = formatDay(date, { weekday: "long", day: undefined, month: undefined, year: undefined });
  return (
    <div className="bg-muted grid gap-3 rounded-xl p-4 text-sm" role="status" data-testid="no-slots">
      <p className="flex gap-2.5">
        <CalendarX2 aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
        <span>
          {t.calendar.noSlots[reason](dentist, weekday)}
          {reason === "noHours" && !hoursHref ? ` ${t.calendar.askOwner}` : null}
        </span>
      </p>
      {hoursHref || nextDay ? (
        <div className="flex flex-wrap gap-2">
          {nextDay ? (
            <Button type="button" size="sm" onClick={() => onPickDay(nextDay)}>
              {t.calendar.nextDay(formatDay(nextDay, { weekday: "long", month: "long", year: undefined }))}
            </Button>
          ) : null}
          {hoursHref ? (
            <Button asChild size="sm" variant={reason === "noHours" ? "default" : "outline"}>
              <Link href={hoursHref}>{reason === "noHours" ? t.calendar.setHours : t.calendar.seeHours}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
