"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, ClipboardPlus, MessageCircle, MoreHorizontal, Phone } from "lucide-react";
import {
  formatPhone,
  type InteractionKind,
  type WinBackPatientDto,
  type WinBackSegment,
} from "@dentalflow/validation";
import { ServiceIcon } from "@/components/booking/parts";
import { MessageDialog } from "@/components/crm/message-dialog";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { useOrigin } from "@/components/share/qr-code";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { BookingDialog } from "../appointments/booking-dialog";
import { logPatientAction, setRecallOptOutAction, winBackFollowUpsAction, type CrmResult } from "./actions";
import type { CrmContext } from "./lead-board";

const l = t.crm;

/** Patients without a next visit: write to them, call them, or give them all to reception. */
export function WinBackList({
  patients,
  segment,
  bookingPath,
  withFollowUps,
  ...context
}: {
  patients: WinBackPatientDto[];
  segment: WinBackSegment;
  /** The clinic's online booking page, when it is open. */
  bookingPath: string | null;
  withFollowUps: boolean;
} & CrmContext) {
  const upgrade = useUpgrade();
  const origin = useOrigin();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [opened, setOpened] = useState<{ what: "book" | "message"; patient: WinBackPatientDto } | null>(null);
  const [added, setAdded] = useState(0);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Only those still on the list: someone who was called leaves it.
  const selected = patients.filter((p) => picked.has(p.id));
  const all = selected.length === patients.length;
  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const run = (call: () => Promise<CrmResult>) => {
    if (upgrade.blocked()) return;
    setAdded(0);
    startTransition(async () => setError((await call()).error));
  };
  const log = (id: string, kind: InteractionKind) => run(() => logPatientAction(id, { kind }));
  const toFollowUps = (patientIds: string[]) =>
    run(async () => {
      const result = await winBackFollowUpsAction({ patientIds, reason: l.followUpReasons[segment] });
      if (result.ok) {
        setAdded(result.created ?? 0);
        setPicked(new Set());
      }
      return result;
    });
  const open = (what: "book" | "message", patient: WinBackPatientDto) => {
    if (!upgrade.blocked()) setOpened({ what, patient });
  };

  return (
    <>
      {error || added > 0 ? (
        <div className="border-b p-3 sm:px-4">
          <FormError message={error} />
          {added > 0 && !error ? (
            <p
              role="status"
              className="bg-accent text-accent-foreground flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2.5 text-sm font-medium"
            >
              {l.added(added)}
              <Link href="/follow-ups" className="text-primary underline underline-offset-4">
                {l.seeFollowUps}
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
      {withFollowUps && patients.length > 0 ? (
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2 text-sm">
          <label className="flex cursor-pointer items-center gap-3 py-1.5 font-medium">
            <input
              type="checkbox"
              className="accent-primary size-4.5"
              checked={all}
              ref={(node) => {
                if (node) node.indeterminate = selected.length > 0 && !all;
              }}
              onChange={() => setPicked(all ? new Set() : new Set(patients.map((p) => p.id)))}
            />
            {selected.length > 0 ? l.selected(selected.length) : l.selectAll}
          </label>
          {selected.length > 0 ? (
            <Button size="sm" disabled={pending} onClick={() => toFollowUps(selected.map((p) => p.id))}>
              <ClipboardPlus />
              {l.toFollowUps}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="@container">
        <Table className="table-stack" data-testid="win-back">
          <TableHeader>
            <TableRow>
              {withFollowUps ? <TableHead className="w-10 ps-4" /> : null}
              <TableHead className="px-4">{l.winBackColumns.patient}</TableHead>
              <TableHead className="px-4">{l.winBackColumns.last}</TableHead>
              <TableHead className="px-4">{l.winBackColumns.visits}</TableHead>
              <TableHead className="px-4">
                <span className="sr-only">{l.winBackColumns.actions}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {patients.map((p) => {
              const name = `${p.firstName} ${p.lastName}`;
              return (
                <TableRow key={p.id} data-patient={p.lastName} className="relative">
                  {withFollowUps ? (
                    <TableCell className="ps-4 @max-[52rem]:absolute @max-[52rem]:end-4 @max-[52rem]:top-4">
                      <input
                        type="checkbox"
                        className="accent-primary block size-4.5 cursor-pointer"
                        aria-label={l.select(name)}
                        checked={picked.has(p.id)}
                        onChange={() => toggle(p.id)}
                      />
                    </TableCell>
                  ) : null}
                  <TableCell className="px-4">
                    <div className="grid gap-0.5 pe-8">
                      <Link href={`/patients/${p.id}`} className="w-fit font-medium hover:underline">
                        {p.lastName.toUpperCase()} {p.firstName}
                      </Link>
                      <a href={`tel:${p.phone}`} className="text-muted-foreground w-fit text-xs tabular-nums hover:underline">
                        {formatPhone(p.phone)}
                      </a>
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    <span className="flex items-center gap-3">
                      <ServiceIcon service={p.lastVisit.service} />
                      <span className="grid gap-0.5">
                        <span>{p.lastVisit.service.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {formatDate(p.lastVisit.startsAt, context.timeZone)}
                          <span className="@[52rem]:hidden"> · {l.visits(p.visits)}</span>
                        </span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="px-4 tabular-nums @max-[52rem]:hidden!">{l.visits(p.visits)}</TableCell>
                  <TableCell className="px-4">
                    <div className="flex gap-1.5 @max-[52rem]:mt-1 @[52rem]:justify-end">
                      <Button size="sm" onClick={() => open("message", p)}>
                        <MessageCircle />
                        {l.whatsapp}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => open("book", p)}>
                        <CalendarPlus />
                        {l.book}
                      </Button>
                      <Button asChild size="icon-sm" variant="outline" className="@[52rem]:hidden">
                        <a href={`tel:${p.phone}`} aria-label={`${l.call} ${name}`}>
                          <Phone />
                        </a>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={l.more(name)}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => log(p.id, "CALL")}>{l.called}</DropdownMenuItem>
                          {withFollowUps ? (
                            <DropdownMenuItem onSelect={() => toFollowUps([p.id])}>{l.toFollowUps}</DropdownMenuItem>
                          ) : null}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => run(() => setRecallOptOutAction(p.id, true))}
                          >
                            {l.optOut}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {opened?.what === "book" ? (
        <BookingDialog
          draft={{ date: context.today }}
          onClose={() => setOpened(null)}
          dentists={context.dentists}
          services={context.services}
          timeZone={context.timeZone}
          initialPatient={opened.patient}
        />
      ) : null}
      {opened?.what === "message" ? (
        <MessageDialog
          name={opened.patient.firstName}
          phone={opened.patient.phone}
          text={[
            l.message[segment](opened.patient.firstName, context.clinic),
            bookingPath ? l.message.link(origin + bookingPath) : null,
          ]
            .filter(Boolean)
            .join("\n")}
          onClose={() => setOpened(null)}
          onSent={() => log(opened.patient.id, "WHATSAPP")}
        />
      ) : null}
    </>
  );
}
