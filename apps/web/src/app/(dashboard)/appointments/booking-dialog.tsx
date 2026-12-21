"use client";

import { useEffect, useId, useState, useTransition } from "react";
import {
  formatPhone,
  type DentistDto,
  type FreeSlotDto,
  type PatientDto,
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
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/form-field";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { createAppointmentAction, freeSlotsAction, searchPatientsAction } from "./actions";
import type { BookingDraft } from "./calendar-types";

const selectClass =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

export function BookingDialog({
  draft,
  onClose,
  dentists,
  services,
  timeZone,
  initialPatient,
  followUp,
}: {
  draft: BookingDraft | null;
  onClose: () => void;
  dentists: DentistDto[];
  services: ServiceDto[];
  timeZone: string;
  initialPatient?: Pick<PatientDto, "id" | "firstName" | "lastName" | "phone">;
  /** Booking from a follow-up: links the new visit to the task. */
  followUp?: { id: string; reason: string; serviceId?: string | null };
}) {
  const uid = useId();
  const activeDentists = dentists.filter((d) => d.active);
  const activeServices = services.filter((s) => s.active);

  const [patient, setPatient] = useState(initialPatient ?? null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientDto[]>([]);
  const [serviceId, setServiceId] = useState(
    activeServices.find((s) => s.id === followUp?.serviceId)?.id ?? activeServices[0]?.id ?? "",
  );
  const [dentistId, setDentistId] = useState(draft?.dentistId ?? activeDentists[0]?.id ?? "");
  const [date, setDate] = useState(draft?.date ?? "");
  const [startsAt, setStartsAt] = useState(draft?.startsAt ?? "");
  const [slots, setSlots] = useState<FreeSlotDto[] | null>(null);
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
    freeSlotsAction({ serviceId, dentistId, date }).then((list) => {
      if (cancelled) return;
      setSlots(list);
      setStartsAt((current) =>
        list.some((s) => s.startsAt === current) ? current : (list[0]?.startsAt ?? ""),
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
      const result = await createAppointmentAction({
        patientId: patient.id,
        dentistId,
        serviceId,
        startsAt,
        notes: notes || undefined,
        followUpTaskId: followUp?.id,
      });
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
            {followUp ? t.calendar.fromFollowUp(followUp.reason) : t.calendar.bookSubtitle}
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

          <div className="grid gap-2">
            <Label htmlFor={`${uid}-patient`}>{t.calendar.patient}</Label>
            {patient ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm" data-testid="booking-patient">
                <span>
                  <span className="font-medium">
                    {patient.firstName} {patient.lastName}
                  </span>{" "}
                  <span className="text-muted-foreground tabular-nums">{formatPhone(patient.phone)}</span>
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPatient(null)}>
                  {t.calendar.changePatient}
                </Button>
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
                <ul className="max-h-40 overflow-y-auto rounded-md border text-sm" role="listbox" aria-label={t.calendar.patient}>
                  {results.length === 0 ? (
                    <li className="text-muted-foreground px-3 py-2">{t.calendar.noPatient}</li>
                  ) : (
                    results.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={false}
                          className="hover:bg-accent flex w-full justify-between px-3 py-2 text-left"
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
              <select id={`${uid}-service`} className={selectClass} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({t.setup.services.minutes(s.durationMinutes)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-dentist`}>{t.calendar.dentist}</Label>
              <select id={`${uid}-dentist`} className={selectClass} value={dentistId} onChange={(e) => setDentistId(e.target.value)}>
                {activeDentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.displayName}
                  </option>
                ))}
              </select>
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
            ) : slots.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t.calendar.noSlots}</p>
            ) : (
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto" data-testid="free-slots">
                {slots.map((slot) => (
                  <button
                    key={slot.startsAt}
                    type="button"
                    aria-pressed={slot.startsAt === startsAt}
                    onClick={() => setStartsAt(slot.startsAt)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-sm tabular-nums",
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
            <Button type="submit" disabled={pending || !patient || !startsAt || !slots?.length}>
              {t.calendar.confirmBooking}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
