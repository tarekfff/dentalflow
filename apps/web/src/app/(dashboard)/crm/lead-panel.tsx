"use client";

import { useCallback, useEffect, useId, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, MessageCircle, MoreHorizontal, Pencil, Phone, UserRound } from "lucide-react";
import { addDays, formatPhone, zonedDate, type LeadDetailDto } from "@dentalflow/validation";
import { INTERACTION_ICONS } from "@/components/crm/interactions";
import { SourceLabel } from "@/components/crm/sources";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { daysAgo, formatDate, formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { deleteLeadAction, leadAction, logLeadAction, moveLeadAction, type CrmResult } from "./actions";
import { NextCall, type CrmContext } from "./lead-board";
import { LeadDialog } from "./lead-dialog";
import { leadName, STAGE_BADGE } from "./lead-style";

const l = t.crm;

/** One request: how to reach the person, what was said, and what comes next. */
export function LeadPanel({
  id,
  context,
  onClose,
  onBook,
  onLose,
  onMessage,
}: {
  id: string;
  context: CrmContext;
  onClose: () => void;
  onBook: (lead: LeadDetailDto) => void;
  onLose: (lead: LeadDetailDto) => void;
  onMessage: (lead: LeadDetailDto) => void;
}) {
  const { today, timeZone, services } = context;
  const upgrade = useUpgrade();
  /** undefined: loading. null: deleted meanwhile. */
  const [lead, setLead] = useState<LeadDetailDto | null>();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const load = useCallback(async () => setLead(await leadAction(id)), [id]);
  useEffect(() => {
    let cancelled = false;
    leadAction(id).then((next) => {
      if (!cancelled) setLead(next);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const run = (call: () => Promise<CrmResult>, then: () => unknown = load) =>
    startTransition(async () => {
      const result = await call();
      setError(result.error);
      if (result.ok) await then();
    });

  const open = lead?.stage === "NEW" || lead?.stage === "CONTACTED";
  const localDay = (iso: string) => daysAgo(zonedDate(new Date(iso), timeZone), today);

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md" data-testid="lead-panel">
        <SheetHeader className="gap-2 border-b p-5 pe-12">
          <SheetTitle className="font-display text-xl leading-tight font-bold">
            {lead ? leadName(lead) : lead === null ? l.gone : l.loading}
          </SheetTitle>
          <SheetDescription asChild>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {lead ? (
                <>
                  <StatusPill className={STAGE_BADGE[lead.stage]}>{l.stages[lead.stage]}</StatusPill>
                  <SourceLabel source={lead.source} />
                  <span>{l.received(localDay(lead.createdAt))}</span>
                </>
              ) : null}
            </div>
          </SheetDescription>
        </SheetHeader>

        {lead === undefined ? (
          <div className="grid gap-4 p-5">
            <Skeleton className="h-10" />
            <Skeleton className="h-40" />
          </div>
        ) : lead ? (
          <div className="grid gap-6 p-5">
            <FormError message={error} />
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline" size="lg">
                <a href={`tel:${lead.phone}`}>
                  <Phone />
                  {formatPhone(lead.phone)}
                </a>
              </Button>
              <Button variant="outline" size="lg" onClick={() => onMessage(lead)}>
                <MessageCircle />
                {l.whatsapp}
              </Button>
              {open || lead.stage === "LOST" ? (
                <Button size="lg" className="col-span-2" onClick={() => onBook(lead)}>
                  <CalendarPlus />
                  {l.book}
                </Button>
              ) : null}
            </div>

            <dl className="grid gap-3 text-sm">
              <Row label={l.about.service}>
                {lead.service?.name ?? l.noService}
                {lead.value ? <span className="text-muted-foreground"> · {formatMoney(lead.value)}</span> : null}
              </Row>
              {lead.note ? <Row label={l.about.note}>{lead.note}</Row> : null}
              {lead.lostReason ? <Row label={l.about.reason}>{l.lostReasons[lead.lostReason]}</Row> : null}
              {lead.appointment ? (
                <Row label={l.stages.BOOKED}>
                  {formatDate(lead.appointment.startsAt, timeZone)}, {formatTime(lead.appointment.startsAt, timeZone)}
                </Row>
              ) : null}
              {open && lead.nextActionOn ? <NextCall date={lead.nextActionOn} today={today} /> : null}
            </dl>

            <div className="flex flex-wrap gap-2">
              {lead.patientId ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={`/patients/${lead.patientId}`}>
                    <UserRound />
                    {l.record}
                  </Link>
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => !upgrade.blocked() && setEditing(true)}>
                <Pencil />
                {t.setup.edit}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={l.more(leadName(lead))}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {lead.stage === "LOST" ? (
                    <DropdownMenuItem onSelect={() => run(() => moveLeadAction(lead.id, { stage: "CONTACTED" }))}>
                      {l.reopen}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onSelect={() => onLose(lead)}>{l.lose}</DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}>
                    {l.remove}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <LogForm
              key={lead.interactions.length}
              today={today}
              withNext={open}
              pending={pending}
              onSave={(input, next) => run(() => logLeadAction(lead.id, input, next))}
            />

            <section className="grid gap-3">
              <h3 className="text-sm font-semibold">{l.history}</h3>
              <ol className="grid gap-4 text-sm">
                {lead.interactions.map((i) => {
                  const Icon = INTERACTION_ICONS[i.kind];
                  return (
                    <li key={i.id} className="flex gap-3">
                      <Icon aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
                      <span className="grid gap-0.5">
                        <span className="font-medium">{l.interactions[i.kind]}</span>
                        {i.note ? <span>{i.note}</span> : null}
                        <span className="text-muted-foreground text-xs">
                          {[localDay(i.createdAt), formatTime(i.createdAt, timeZone), i.by].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </li>
                  );
                })}
                <li className="text-muted-foreground text-xs">
                  {l.createdBy(lead.createdBy)}, {localDay(lead.createdAt)}
                </li>
              </ol>
            </section>
          </div>
        ) : null}

        {lead ? (
          <>
            <LeadDialog
              lead={lead}
              services={services}
              open={editing}
              onOpenChange={(next) => {
                setEditing(next);
                if (!next) void load();
              }}
            />
            <Dialog open={removing} onOpenChange={setRemoving}>
              <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                  <DialogTitle>{l.removeTitle}</DialogTitle>
                  <DialogDescription>{l.removeText}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setRemoving(false)}>
                    {t.setup.cancel}
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={pending}
                    onClick={() => run(() => deleteLeadAction(lead.id), onClose)}
                  >
                    {l.removeConfirm}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

const LOG_KINDS = ["CALL", "NO_ANSWER", "NOTE"] as const;

/** What happened, in one tap and a few words. */
export function LogForm({
  today,
  withNext,
  pending,
  onSave,
}: {
  today: string;
  /** Asks when to call again. */
  withNext: boolean;
  pending: boolean;
  onSave: (input: { kind: (typeof LOG_KINDS)[number]; note: string }, next?: string | null) => void;
}) {
  const uid = useId();
  const upgrade = useUpgrade();
  const [kind, setKind] = useState<(typeof LOG_KINDS)[number] | null>(null);
  const [note, setNote] = useState("");
  const [next, setNext] = useState<string>("");
  const nextOptions = [
    { value: "", label: l.logNextOptions.none },
    { value: addDays(today, 1), label: l.logNextOptions.tomorrow },
    { value: addDays(today, 3), label: l.logNextOptions.threeDays },
    { value: addDays(today, 7), label: l.logNextOptions.week },
  ];
  return (
    <form
      method="post"
      className="bg-secondary/60 grid gap-3 rounded-2xl p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (kind) onSave({ kind, note }, withNext && kind !== "NOTE" ? next || null : undefined);
      }}
    >
      <fieldset className="grid gap-2.5">
        <legend className="mb-2.5 text-sm font-semibold">{l.logTitle}</legend>
        <div className="flex flex-wrap gap-1.5">
          {LOG_KINDS.map((value) => {
            const Icon = INTERACTION_ICONS[value];
            return (
              <Chip
                key={value}
                on={kind === value}
                onClick={() => {
                  if (upgrade.blocked()) return;
                  setKind(value);
                  if (value === "NO_ANSWER" && !next) setNext(addDays(today, 1));
                }}
              >
                <Icon aria-hidden className="size-4" />
                {l.log[value]}
              </Chip>
            );
          })}
        </div>
      </fieldset>
      {kind ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-note`}>{l.logNote}</Label>
            <Textarea
              id={`${uid}-note`}
              rows={2}
              required={kind === "NOTE"}
              maxLength={1000}
              className="bg-card"
              placeholder={l.logNotePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {withNext && kind !== "NOTE" ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{l.logNext}</legend>
              <div className="flex flex-wrap gap-1.5">
                {nextOptions.map((o) => (
                  <Chip key={o.label} on={next === o.value} onClick={() => setNext(o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
          ) : null}
          <Button type="submit" size="sm" className="w-fit" disabled={pending || (kind === "NOTE" && !note.trim())}>
            {l.logSave}
          </Button>
        </>
      ) : null}
    </form>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "focus-visible:ring-ring/50 flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm outline-none focus-visible:ring-[3px]",
        on ? "border-primary bg-primary text-primary-foreground font-medium" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
