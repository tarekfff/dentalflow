"use client";

import { useState, useTransition } from "react";
import { CalendarCheck, CalendarX2, Inbox, Plus, Send, UserRoundX, type LucideIcon } from "lucide-react";
import { zonedDate, type PatientDto, type TimelineEntryDto } from "@dentalflow/validation";
import { INTERACTION_ICONS } from "@/components/crm/interactions";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { daysAgo, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { logPatientAction } from "../../crm/actions";
import { LogForm } from "../../crm/lead-panel";

const l = t.crm;
const SHOWN = 8;

const VISIT_ICONS: Record<"COMPLETED" | "CANCELLED" | "NO_SHOW", LucideIcon> = {
  COMPLETED: CalendarCheck,
  CANCELLED: CalendarX2,
  NO_SHOW: UserRoundX,
};

function describe(e: TimelineEntryDto): { Icon: LucideIcon; title: string; details: (string | null)[]; quiet?: boolean } {
  switch (e.type) {
    case "visit":
      return {
        Icon: VISIT_ICONS[e.status],
        title: `${l.visit[e.status]} · ${e.service.name}`,
        details: [e.dentist, e.reason],
        quiet: e.status !== "COMPLETED",
      };
    case "message":
      return { Icon: Send, title: l.messages[e.kind] ?? l.messageSent, details: [t.patients.channels[e.channel]] };
    case "interaction":
      return { Icon: INTERACTION_ICONS[e.kind], title: l.interactions[e.kind], details: [e.by] };
    case "request":
      return { Icon: Inbox, title: l.requestFrom(l.sources[e.source]), details: [e.service] };
  }
}

/** Everything that happened with the patient, and a way to add what was just said. */
export function PatientTimeline({
  patient,
  entries,
  today,
  timeZone,
  crm,
}: {
  patient: Pick<PatientDto, "id" | "firstName" | "lastName">;
  entries: TimelineEntryDto[];
  today: string;
  timeZone: string;
  /** Calls and notes are part of the CRM. */
  crm: boolean;
}) {
  const upgrade = useUpgrade();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{l.timeline}</CardTitle>
        {entries.length === 0 ? <CardDescription>{l.timelineEmpty}</CardDescription> : null}
        {crm ? (
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => !upgrade.blocked() && setOpen(true)}>
              <Plus />
              {l.addNote}
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      {entries.length > 0 ? (
        <CardContent className="grid gap-4">
          <ol className="grid text-sm" data-testid="patient-timeline">
            {(all ? entries : entries.slice(0, SHOWN)).map((e) => {
              const { Icon, title, details, quiet } = describe(e);
              return (
                <li key={e.id} className="group flex gap-3.5">
                  <span className="grid justify-items-center" aria-hidden>
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full",
                        quiet ? "bg-secondary text-muted-foreground" : "bg-accent text-primary",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="bg-border w-px flex-1 group-last:hidden" />
                  </span>
                  <span className="grid min-w-0 gap-0.5 pt-1 pb-5 group-last:pb-0">
                    <span className="font-medium">{title}</span>
                    {e.type === "interaction" && e.note ? <span className="whitespace-pre-wrap">{e.note}</span> : null}
                    <span className="text-muted-foreground text-xs">
                      {[daysAgo(zonedDate(new Date(e.at), timeZone), today), formatTime(e.at, timeZone), ...details]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          {!all && entries.length > SHOWN ? (
            <Button variant="ghost" size="sm" className="w-fit" onClick={() => setAll(true)}>
              {l.showAll} ({entries.length})
            </Button>
          ) : null}
        </CardContent>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{l.addNote}</DialogTitle>
            <DialogDescription>{l.addNoteSubtitle(`${patient.firstName} ${patient.lastName}`)}</DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <LogForm
            today={today}
            withNext={false}
            pending={pending}
            onSave={(input) =>
              startTransition(async () => {
                const result = await logPatientAction(patient.id, input);
                setError(result.error);
                if (result.ok) setOpen(false);
              })
            }
          />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
