"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, MoreHorizontal } from "lucide-react";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import {
  FOLLOW_UP_TRANSITIONS,
  formatPhone,
  type DentistDto,
  type FollowUpDto,
  type FollowUpStatus,
  type ServiceDto,
} from "@dentalflow/validation";
import { DueDate, FollowUpReason, FollowUpStatusLabel, GroupTitle } from "@/components/follow-ups/parts";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/form-field";
import { formatDate, formatTime } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { BookingDialog } from "../appointments/booking-dialog";
import { followUpAction } from "./actions";

type Action = Exclude<FollowUpStatus, "BOOKED" | "PENDING">;

const ACTION_LABEL: Record<Action, string> = {
  CONTACTED: t.followUps.actions.contacted,
  UNREACHABLE: t.followUps.actions.unreachable,
  POSTPONED: t.followUps.actions.postpone,
  COMPLETED: t.followUps.actions.complete,
  CANCELLED: t.followUps.actions.cancel,
};

interface Handlers {
  today: string;
  timeZone: string;
  onBook: (task: FollowUpDto) => void;
  onAction: (task: FollowUpDto, action: Action) => void;
}

type DueGroup = "late" | "today" | "later" | "closed";

function dueGroup(f: FollowUpDto, today: string): DueGroup {
  if (["BOOKED", "COMPLETED", "CANCELLED"].includes(f.status)) return "closed";
  if ((f.dueTo ?? f.dueFrom) < today) return "late";
  return f.dueFrom <= today ? "today" : "later";
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

const GROUPS: { id: DueGroup; title: string | null }[] = [
  { id: "late", title: t.followUps.overdue },
  { id: "today", title: t.followUps.dueToday },
  { id: "later", title: t.followUps.dueLater },
  { id: "closed", title: null },
];

const features = tableFeatures({});
const column = createColumnHelper<typeof features, FollowUpDto>();

function buildColumns({ today, timeZone, onBook, onAction }: Handlers) {
  return column.columns([
    column.display({
      id: "due",
      header: t.followUps.columns.due,
      cell: ({ row }) => {
        const f = row.original;
        const late = dueGroup(f, today) === "late";
        return (
          <DueDate
            from={f.dueFrom}
            to={f.dueTo}
            late={late}
            daysLate={late ? daysBetween(f.dueTo ?? f.dueFrom, today) : undefined}
          />
        );
      },
    }),
    column.display({
      id: "patient",
      header: t.followUps.columns.patient,
      cell: ({ row }) => {
        const p = row.original.patient;
        return (
          <div className="grid gap-0.5">
            <Link href={`/patients/${p.id}`} className="font-medium hover:underline">
              {p.lastName.toUpperCase()} {p.firstName}
            </Link>
            <a href={`tel:${p.phone}`} className="text-muted-foreground text-xs tabular-nums hover:underline">
              {formatPhone(p.phone)}
            </a>
          </div>
        );
      },
    }),
    column.display({
      id: "reason",
      header: t.followUps.columns.reason,
      cell: ({ row }) => {
        const f = row.original;
        return (
          <div className="whitespace-normal @[52rem]:max-w-96 @[52rem]:min-w-52">
            <FollowUpReason
              reason={f.reason}
              service={f.service?.name}
              note={f.lastNote}
              details={[
                t.followUps.kinds[f.kind],
                f.service?.name,
                f.contactAttempts ? t.followUps.attempts(f.contactAttempts) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          </div>
        );
      },
    }),
    column.display({
      id: "dentist",
      header: t.followUps.columns.dentist,
      cell: ({ row }) => {
        const { dentist, assignedTo } = row.original;
        return (
          <div className="grid gap-0.5 whitespace-nowrap">
            {dentist ? (
              <span className="flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: dentist.color }} />
                {dentist.displayName}
              </span>
            ) : null}
            {assignedTo ? (
              <span className="text-muted-foreground text-xs">
                {t.followUps.assignedTo} {assignedTo.name}
              </span>
            ) : null}
          </div>
        );
      },
    }),
    column.display({
      id: "status",
      header: t.followUps.columns.status,
      cell: ({ row }) => {
        const f = row.original;
        return (
          <div className="grid gap-1">
            <FollowUpStatusLabel status={f.status} />
            {f.appointment ? (
              <span className="text-muted-foreground text-xs whitespace-nowrap">
                {t.followUps.bookedFor(
                  `${formatDate(f.appointment.startsAt, timeZone)} · ${formatTime(f.appointment.startsAt, timeZone)}`,
                )}
              </span>
            ) : null}
          </div>
        );
      },
    }),
    column.display({
      id: "actions",
      header: () => <span className="sr-only">{t.followUps.columns.actions}</span>,
      cell: ({ row }) => {
        const f = row.original;
        const allowed = FOLLOW_UP_TRANSITIONS[f.status] as Action[];
        if (allowed.length === 0) return null;
        const canBook = f.kind === "APPOINTMENT" && f.status !== "BOOKED";
        return (
          <div className="flex gap-1 @max-[52rem]:mt-1 @[52rem]:justify-end">
            {canBook ? (
              <Button size="sm" variant="outline" onClick={() => onBook(f)}>
                <CalendarPlus />
                {t.followUps.actions.book}
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" aria-label={t.followUps.actions.more}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {allowed
                  .filter((a) => a !== "CANCELLED")
                  .map((a) => (
                    <DropdownMenuItem key={a} onSelect={() => onAction(f, a)}>
                      {ACTION_LABEL[a]}
                    </DropdownMenuItem>
                  ))}
                {allowed.includes("CANCELLED") ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => onAction(f, "CANCELLED")}>
                      {ACTION_LABEL.CANCELLED}
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    }),
  ]);
}

/** Reception's follow-up list: call, postpone, book, complete. */
export function FollowUpsTable({
  followUps,
  today,
  timeZone,
  dentists,
  services,
}: {
  followUps: FollowUpDto[];
  today: string;
  timeZone: string;
  dentists: DentistDto[];
  services: ServiceDto[];
}) {
  const [booking, setBooking] = useState<FollowUpDto | null>(null);
  const [acting, setActing] = useState<{ task: FollowUpDto; action: Action } | null>(null);

  const table = useTable({
    features,
    columns: buildColumns({
      today,
      timeZone,
      onBook: setBooking,
      onAction: (task, action) => setActing({ task, action }),
    }),
    data: followUps,
    getRowId: (row) => row.id,
  });

  const groups = GROUPS.map((group) => ({
    ...group,
    rows: table.getRowModel().rows.filter((row) => dueGroup(row.original, today) === group.id),
  })).filter((group) => group.rows.length > 0);

  return (
    <>
      <div className="@container">
        <Table data-testid="follow-ups" className="table-stack">
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead key={header.id} className="px-4">
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          {groups.map((group) => (
            <TableBody key={group.id} className="border-t first-of-type:border-t-0">
              {group.title ? (
                <TableRow className="bg-muted hover:bg-muted">
                  <TableCell colSpan={6} className="px-4 py-2">
                    <GroupTitle count={group.rows.length} late={group.id === "late"}>
                      {group.title}
                    </GroupTitle>
                  </TableCell>
                </TableRow>
              ) : null}
              {group.rows.map((row) => (
                <TableRow key={row.id} data-follow-up={row.original.patient.lastName}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id} className="px-4 align-top">
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          ))}
        </Table>
      </div>

      {booking ? (
        <BookingDialog
          key={booking.id}
          draft={{ date: booking.dueFrom > today ? booking.dueFrom : today, dentistId: booking.dentist?.id }}
          onClose={() => setBooking(null)}
          dentists={dentists}
          services={services}
          timeZone={timeZone}
          initialPatient={booking.patient}
          followUp={{ id: booking.id, reason: booking.reason, serviceId: booking.service?.id }}
        />
      ) : null}
      {acting ? (
        <ActionDialog
          key={`${acting.task.id}-${acting.action}`}
          task={acting.task}
          action={acting.action}
          today={today}
          onClose={() => setActing(null)}
        />
      ) : null}
    </>
  );
}

function ActionDialog({
  task,
  action,
  today,
  onClose,
}: {
  task: FollowUpDto;
  action: Action;
  today: string;
  onClose: () => void;
}) {
  const uid = useId();
  const [note, setNote] = useState("");
  const [postponeTo, setPostponeTo] = useState(task.dueFrom > today ? task.dueFrom : today);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      const result = await followUpAction(task.id, {
        status: action,
        note: note || undefined,
        postponeTo: action === "POSTPONED" ? postponeTo : undefined,
      });
      if (result.ok) onClose();
      else setError(result.error);
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          method="post"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{action === "POSTPONED" ? t.followUps.postponeTitle : ACTION_LABEL[action]}</DialogTitle>
            <DialogDescription>
              {task.patient.firstName} {task.patient.lastName} · {task.reason}
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          {action === "POSTPONED" ? (
            <div className="grid gap-2">
              <Label htmlFor={`${uid}-date`}>{t.followUps.postponeTo}</Label>
              <Input
                id={`${uid}-date`}
                type="date"
                required
                value={postponeTo}
                onChange={(e) => setPostponeTo(e.target.value)}
              />
            </div>
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor={`${uid}-note`}>{t.followUps.noteLabel}</Label>
            <Textarea
              id={`${uid}-note`}
              rows={2}
              placeholder={t.followUps.notePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t.setup.cancel}
            </Button>
            <Button
              type="submit"
              variant={action === "CANCELLED" ? "destructive" : "default"}
              disabled={pending || (action === "POSTPONED" && !postponeTo)}
            >
              {t.followUps.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
