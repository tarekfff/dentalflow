"use client";

import { useState } from "react";
import type { AppointmentHistoryDto } from "@dentalflow/validation";
import { formatDate, formatTime } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { appointmentHistoryAction } from "./actions";

type Line = { at: string; text: string };

function lines(history: AppointmentHistoryDto, timeZone: string): Line[] {
  const changes = history.changes.map((c) => {
    let text: string = t.calendar.historyActions[c.action];
    if (c.action === "moved" && c.before?.startsAt && c.after?.startsAt) {
      text += ` (${formatTime(String(c.before.startsAt), timeZone)} → ${formatTime(String(c.after.startsAt), timeZone)})`;
    }
    if (c.action === "status_changed" && c.after?.status) {
      text += ` : ${t.calendar.statuses[c.after.status as keyof typeof t.calendar.statuses]}`;
    }
    const by = c.actorName ? `par ${c.actorName}` : t.calendar.historyBy[c.actorType];
    return { at: c.createdAt, text: by ? `${text} ${by}` : text };
  });
  const emails = history.notifications.map((n) => ({
    at: n.createdAt,
    text: `${t.calendar.emails[n.kind]} ${t.calendar.emailStatus[n.status]}${
      n.detail === "patient has no email" ? ` (${t.calendar.noEmail})` : ""
    }`,
  }));
  return [...changes, ...emails].sort((a, b) => a.at.localeCompare(b.at));
}

/** Changes and emails of one appointment, loaded when opened. */
export function AppointmentHistory({ appointmentId, timeZone }: { appointmentId: string; timeZone: string }) {
  const [history, setHistory] = useState<AppointmentHistoryDto | null | undefined>(undefined);
  return (
    <details
      className="text-sm"
      onToggle={(e) => {
        if (e.currentTarget.open && history === undefined) {
          appointmentHistoryAction(appointmentId).then(setHistory);
        }
      }}
    >
      <summary className="text-muted-foreground cursor-pointer select-none">{t.calendar.history}</summary>
      {history === undefined ? (
        <p className="text-muted-foreground mt-2">{t.calendar.historyLoading}</p>
      ) : history === null ? (
        <p className="text-destructive mt-2">{t.errors.generic}</p>
      ) : (
        <ol className="mt-2 grid gap-1" data-testid="appointment-history">
          {lines(history, timeZone).map((line, i) => (
            <li key={i} className="flex gap-3">
              <span className="text-muted-foreground w-28 shrink-0 tabular-nums">
                {formatDate(line.at, timeZone).replace(/ \d{4}$/, "")} {formatTime(line.at, timeZone)}
              </span>
              <span>{line.text}</span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
