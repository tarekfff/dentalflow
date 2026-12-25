"use client";

import { useOptimistic, useState, useTransition, type DragEvent } from "react";
import { CalendarCheck, CalendarPlus, Inbox, MessageCircle, MoreHorizontal, Phone, PhoneCall } from "lucide-react";
import {
  BOARD_STAGES,
  formatPhone,
  zonedDate,
  type DentistDto,
  type LeadDto,
  type LeadStage,
  type ServiceDto,
} from "@dentalflow/validation";
import { MessageDialog } from "@/components/crm/message-dialog";
import { SourceLabel } from "@/components/crm/sources";
import { EmptyState } from "@/components/empty-state";
import { FormError } from "@/components/form-field";
import { useUpgrade } from "@/components/plans/upgrade";
import { SERVICE_ICON_COMPONENTS } from "@/components/services/service-icons";
import { serviceLook } from "@/components/services/service-look";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { daysAgo, formatDate, formatDay, formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { BookingDialog } from "../appointments/booking-dialog";
import { logLeadAction, moveLeadAction } from "./actions";
import { LeadPanel } from "./lead-panel";
import { leadName, STAGE_DOT } from "./lead-style";
import { LostDialog } from "./lost-dialog";

const l = t.crm;

type BoardStage = (typeof BOARD_STAGES)[number];

export interface CrmContext {
  today: string;
  timeZone: string;
  clinic: string;
  dentists: DentistDto[];
  services: ServiceDto[];
}

/** What can be opened over the board. */
type Opened =
  | { what: "panel"; id: string }
  | { what: "book" | "lose" | "message"; lead: LeadDto };

/**
 * Requests by stage. With a mouse they are dragged from column to column; the menu does
 * the same with a keyboard, and phones show one column at a time.
 */
export function LeadBoard({ leads, lost = false, ...context }: { leads: LeadDto[]; lost?: boolean } & CrmContext) {
  const upgrade = useUpgrade();
  const [shown, moveShown] = useOptimistic(leads, (all, move: { id: string; stage: LeadStage }) =>
    all.map((lead) => (lead.id === move.id ? { ...lead, stage: move.stage } : lead)),
  );
  const [opened, setOpened] = useState<Opened | null>(null);
  const [tab, setTab] = useState<BoardStage>("NEW");
  const [over, setOver] = useState<BoardStage | null>(null);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  const close = () => setOpened(null);

  const open = (next: Opened) => {
    if (next.what !== "panel" && upgrade.blocked()) return;
    setOpened(next);
  };

  const move = (lead: LeadDto, stage: LeadStage) => {
    if (stage === lead.stage || upgrade.blocked()) return;
    if (stage === "BOOKED") return lead.stage === "WON" ? undefined : setOpened({ what: "book", lead });
    if (stage === "LOST") return setOpened({ what: "lose", lead });
    startTransition(async () => {
      moveShown({ id: lead.id, stage });
      setError((await moveLeadAction(lead.id, { stage })).error);
    });
  };

  const card = (lead: LeadDto) => (
    <LeadCard key={lead.id} lead={lead} context={context} onOpen={open} onMove={(stage) => move(lead, stage)} />
  );

  const drop = (stage: BoardStage) => ({
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(stage);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(null);
      const lead = shown.find((x) => x.id === e.dataTransfer.getData("text/plain"));
      if (lead) move(lead, stage);
    },
  });

  return (
    <>
      <FormError message={error} />
      {lost ? (
        shown.length === 0 ? (
          <EmptyState icon={Inbox}>{l.emptyLost}</EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="lost-leads">
            {shown.map(card)}
          </ul>
        )
      ) : (
        <>
          {/* Phones: one stage at a time. */}
          <div role="group" aria-label={l.stage} className="grid grid-cols-4 gap-1.5 lg:hidden">
            {BOARD_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                aria-pressed={tab === stage}
                onClick={() => setTab(stage)}
                className={cn(
                  "focus-visible:ring-ring/50 grid justify-items-center gap-0.5 rounded-xl border px-1 py-2 text-xs font-medium outline-none focus-visible:ring-[3px]",
                  tab === stage ? "border-primary bg-primary/8 text-primary" : "bg-card text-muted-foreground",
                )}
              >
                <span className="text-foreground text-lg leading-none font-bold tabular-nums">
                  {shown.filter((x) => x.stage === stage).length}
                </span>
                {l.columns[stage]}
              </button>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-4" data-testid="lead-board">
            {BOARD_STAGES.map((stage) => {
              const own = shown.filter((x) => x.stage === stage);
              const value = own.reduce((sum, x) => sum + (x.value ?? 0), 0);
              return (
                <section
                  key={stage}
                  aria-label={l.columns[stage]}
                  data-stage={stage}
                  {...drop(stage)}
                  className={cn(
                    "bg-secondary/60 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-2xl border border-transparent p-2.5 lg:grid lg:min-h-96",
                    tab === stage ? "grid" : "hidden",
                    over === stage && "border-primary bg-primary/8",
                  )}
                >
                  <h2 className="flex items-center gap-2 px-1.5 pt-1 font-sans text-sm font-semibold max-lg:hidden">
                    <span aria-hidden className={cn("size-2 rounded-full", STAGE_DOT[stage])} />
                    {l.columns[stage]}
                    <span className="text-muted-foreground font-medium tabular-nums">{own.length}</span>
                    {value > 0 ? (
                      <span className="text-muted-foreground ms-auto text-xs font-medium tabular-nums">
                        {formatMoney(value)}
                      </span>
                    ) : null}
                  </h2>
                  {own.length === 0 ? (
                    <p className="text-muted-foreground px-3 py-8 text-center text-sm">{l.columnHints[stage]}</p>
                  ) : (
                    <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">{own.map(card)}</ul>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {opened?.what === "panel" ? (
        <LeadPanel
          id={opened.id}
          context={context}
          onClose={close}
          onBook={(lead) => open({ what: "book", lead })}
          onLose={(lead) => open({ what: "lose", lead })}
          onMessage={(lead) => open({ what: "message", lead })}
        />
      ) : null}
      {opened?.what === "book" ? (
        <BookingDialog
          draft={{ date: context.today }}
          onClose={close}
          dentists={context.dentists}
          services={context.services}
          timeZone={context.timeZone}
          lead={{ ...opened.lead, serviceId: opened.lead.service?.id }}
        />
      ) : null}
      {opened?.what === "lose" ? <LostDialog lead={opened.lead} onClose={close} /> : null}
      {opened?.what === "message" ? (
        <MessageDialog
          name={opened.lead.firstName}
          phone={opened.lead.phone}
          text={l.message.request(opened.lead.firstName, context.clinic, opened.lead.service?.name ?? null)}
          onClose={close}
          onSent={() => startTransition(async () => void (await logLeadAction(opened.lead.id, { kind: "WHATSAPP" })))}
        />
      ) : null}
    </>
  );
}

function LeadCard({
  lead,
  context: { today, timeZone },
  onOpen,
  onMove,
}: {
  lead: LeadDto;
  context: CrmContext;
  onOpen: (opened: Opened) => void;
  onMove: (stage: LeadStage) => void;
}) {
  const name = leadName(lead);
  const look = lead.service ? serviceLook(lead.service) : null;
  const Icon = look?.Icon ?? SERVICE_ICON_COMPONENTS.tooth;
  const open = lead.stage === "NEW" || lead.stage === "CONTACTED";
  const targets: LeadStage[] = (["NEW", "CONTACTED", "BOOKED", "WON", "LOST"] as const).filter((s) => s !== lead.stage);
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", lead.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      data-lead={lead.firstName}
      className="bg-card shadow-surface relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 rounded-xl border p-3 text-sm lg:cursor-grab lg:active:cursor-grabbing"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden
          className="bg-secondary text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg"
          style={look ? { backgroundColor: look.ground, color: look.text } : undefined}
        >
          <Icon className="size-6.5" />
        </span>
        <div className="grid min-w-0 flex-1 gap-0.5">
          {/* The button covers the whole card. */}
          <button
            type="button"
            aria-label={l.open(name)}
            onClick={() => onOpen({ what: "panel", id: lead.id })}
            className="focus-visible:after:ring-ring/50 text-start leading-snug font-semibold break-words outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px]"
          >
            {name}
          </button>
          <span className="text-muted-foreground text-xs">
            {[lead.service?.name ?? l.noService, lead.value ? formatMoney(lead.value) : null].filter(Boolean).join(" · ")}
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="relative -me-1.5 -mt-1" aria-label={l.move(name)}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{l.moveTo}</DropdownMenuLabel>
            {targets
              .filter((s) => s !== "LOST" && !(s === "BOOKED" && !open && lead.stage !== "LOST"))
              .map((stage) => (
                <DropdownMenuItem key={stage} onSelect={() => onMove(stage)}>
                  <span aria-hidden className={cn("size-2 rounded-full", STAGE_DOT[stage])} />
                  {l.columns[stage]}
                </DropdownMenuItem>
              ))}
            {lead.stage !== "LOST" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => onMove("LOST")}>
                  {l.lose}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {lead.note ? <p className="text-muted-foreground line-clamp-2 text-xs">«&nbsp;{lead.note}&nbsp;»</p> : null}
      {open && lead.nextActionOn ? <NextCall date={lead.nextActionOn} today={today} /> : null}
      {lead.appointment ? (
        <span className="flex items-center gap-1.5 text-xs font-medium">
          <CalendarCheck aria-hidden className="text-primary size-3.5" />
          {l.visitOn(`${formatDate(lead.appointment.startsAt, timeZone)}, ${formatTime(lead.appointment.startsAt, timeZone)}`)}
        </span>
      ) : null}
      {lead.lostReason ? <span className="text-xs font-medium">{l.lostReasons[lead.lostReason]}</span> : null}

      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
        <SourceLabel source={lead.source} />
        <span>
          {lead.contactAttempts > 0 && open ? `${l.attempts(lead.contactAttempts)} · ` : null}
          {daysAgo(zonedDate(new Date(lead.createdAt), timeZone), today)}
        </span>
      </div>

      {open ? (
        <div className="relative grid grid-cols-[1fr_1fr_1.6fr] gap-1.5 border-t pt-2.5">
          <Button asChild variant="outline" size="sm">
            <a href={`tel:${lead.phone}`} aria-label={`${l.call} ${name}`} title={formatPhone(lead.phone)}>
              <Phone />
            </a>
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`${l.whatsapp} ${name}`}
            title={l.whatsapp}
            onClick={() => onOpen({ what: "message", lead })}
          >
            <MessageCircle />
          </Button>
          <Button size="sm" aria-label={`${l.book} ${name}`} onClick={() => onOpen({ what: "book", lead })}>
            <CalendarPlus />
            RDV
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function NextCall({ date, today }: { date: string; today: string }) {
  const late = date < today;
  const label = late
    ? l.callLate(formatDay(date, { year: undefined }))
    : date === today
      ? l.callToday
      : l.callOn(formatDay(date, { year: undefined }));
  return (
    <span
      className={cn(
        "flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs leading-none font-medium",
        late
          ? "bg-destructive/10 text-destructive"
          : date === today
            ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            : "bg-secondary text-muted-foreground",
      )}
    >
      <PhoneCall aria-hidden className="size-3" />
      {label}
    </span>
  );
}
