import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardPlus, HeartHandshake, Mail, Pencil, Phone } from "lucide-react";
import {
  formatPhone,
  zonedDate,
  type AppointmentDto,
  type DentistDto,
  type FollowUpDto,
  type MemberDto,
  type PatientDto,
  type ServiceDto,
  type TimelineEntryDto,
} from "@dentalflow/validation";
import { PersonAvatar } from "@/components/person-avatar";
import { Badge } from "@/components/ui/badge";
import { LockedButton, PlanForm } from "@/components/plans/upgrade";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDate, formatDay, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { setPatientArchivedAction } from "../actions";
import { PatientDialog } from "../patient-dialog";
import { STATUS_BADGE } from "../../appointments/status-style";
import { FollowUpDialog } from "../../follow-ups/follow-up-dialog";
import { FOLLOW_UP_BADGE } from "../../follow-ups/follow-up-style";
import { LeadDialog } from "../../crm/lead-dialog";
import { PatientTimeline } from "./patient-timeline";
import { RecallChoice } from "./recall-choice";

export const metadata: Metadata = { title: t.patients.title };

export default function PatientPage({ params }: PageProps<"/patients/[id]">) {
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground -ms-2 w-fit">
        <Link href="/patients">
          <ArrowLeft className="rtl:rotate-180" />
          {t.patients.back}
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Profile params={params} />
      </Suspense>
    </>
  );
}

function ageOn(dob: string, today: Date): number {
  const [y, m, d] = dob.split("-").map(Number);
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d)) age--;
  return age;
}

async function Profile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token, user } = await requireSession();
  let patient: PatientDto;
  try {
    patient = await apiFetch<PatientDto>(`/patients/${encodeURIComponent(id)}`, { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const tz = user.organization.timezone;
  const now = new Date();
  const withFollowUps = user.plan.features.includes("FOLLOW_UPS");
  const withCrm = user.plan.features.includes("CRM");
  const [upcoming, followUps, dentists, services, members, timeline] = await Promise.all([
    apiFetch<AppointmentDto[]>(
      `/appointments?${new URLSearchParams({
        patientId: patient.id,
        from: now.toISOString(),
        to: new Date(now.getTime() + 92 * 86_400_000).toISOString(),
      })}`,
      { token },
    ),
    withFollowUps
      ? apiFetch<FollowUpDto[]>(`/follow-ups?${new URLSearchParams({ patientId: patient.id, scope: "all" })}`, {
          token,
        })
      : [],
    apiFetch<DentistDto[]>("/dentists", { token }),
    apiFetch<ServiceDto[]>("/services", { token }),
    apiFetch<MemberDto[]>("/organization/members", { token }),
    apiFetch<TimelineEntryDto[]>(`/patients/${patient.id}/timeline`, { token }),
  ]);
  const myDentist = dentists.find((d) => d.userId === user.id && d.active);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <PersonAvatar
            name={`${patient.firstName} ${patient.lastName}`}
            className="font-display size-14 text-lg md:size-16 md:text-xl"
          />
          <div className="grid min-w-0 gap-1">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl leading-tight font-bold tracking-tight md:text-[1.75rem]">
              {patient.firstName} {patient.lastName}
              {patient.archived ? <Badge variant="outline">{t.patients.archivedBadge}</Badge> : null}
            </h1>
            <p className="text-muted-foreground text-sm">
              {t.patients.since} {formatDate(patient.createdAt, tz)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {patient.archived ? null : !withFollowUps ? (
            <LockedButton reason="FOLLOW_UPS">{t.followUps.create}</LockedButton>
          ) : (
            <FollowUpDialog
              patient={patient}
              today={zonedDate(now, tz)}
              dentists={dentists}
              services={services}
              members={members}
              defaultDentistId={myDentist?.id}
              trigger={
                <Button>
                  <ClipboardPlus />
                  {t.followUps.create}
                </Button>
              }
            />
          )}
          {withCrm && !patient.archived ? (
            <LeadDialog
              patient={patient}
              services={services}
              trigger={
                <Button variant="outline">
                  <HeartHandshake />
                  {t.crm.add}
                </Button>
              }
            />
          ) : null}
          <PatientDialog
            patient={patient}
            trigger={
              <Button variant="outline">
                <Pencil />
                {t.setup.edit}
              </Button>
            }
          />
          <PlanForm action={setPatientArchivedAction.bind(null, patient.id, !patient.archived)}>
            <Button type="submit" variant="ghost">
              {patient.archived ? t.setup.restore : t.setup.archive}
            </Button>
          </PlanForm>
        </div>
      </div>

      <div className="grid items-start gap-4 md:gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>{t.patients.contact}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm" data-testid="patient-contact">
              <div className="grid gap-0.5">
                <dt className="text-muted-foreground">{t.patients.phone}</dt>
                <dd>
                  <a
                    href={`tel:${patient.phone}`}
                    className="inline-flex items-center gap-2 tabular-nums hover:underline"
                  >
                    <Phone className="text-primary size-4" />
                    {formatPhone(patient.phone)}
                  </a>
                </dd>
              </div>
              <div className="grid gap-0.5">
                <dt className="text-muted-foreground">{t.patients.email}</dt>
                <dd>
                  {patient.email ? (
                    <a href={`mailto:${patient.email}`} className="inline-flex items-center gap-2 hover:underline">
                      <Mail className="text-primary size-4" />
                      {patient.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="grid gap-0.5">
                <dt className="text-muted-foreground">{t.patients.preferredChannel}</dt>
                <dd>{t.patients.channels[patient.preferredChannel]}</dd>
              </div>
              <div className="grid gap-0.5">
                <dt className="text-muted-foreground">{t.patients.dateOfBirth}</dt>
                <dd>
                  {patient.dateOfBirth
                    ? `${formatDate(`${patient.dateOfBirth}T00:00:00Z`, "UTC")} (${t.patients.age(ageOn(patient.dateOfBirth, new Date()))})`
                    : "—"}
                </dd>
              </div>
            </dl>
            {withCrm ? <RecallChoice patientId={patient.id} optOut={patient.recallOptOut} /> : null}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{t.patients.notes}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap" data-testid="patient-notes">
                {patient.notes ?? <span className="text-muted-foreground">{t.patients.noNotes}</span>}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t.patients.upcoming}</CardTitle>
              {upcoming.length === 0 ? <CardDescription>{t.patients.upcomingEmpty}</CardDescription> : null}
            </CardHeader>
            {upcoming.length > 0 ? (
              <CardContent>
                <ul className="divide-y text-sm" data-testid="patient-upcoming">
                  {upcoming.map((a) => (
                    <li key={a.id}>
                      <Link
                        href={`/appointments?view=day&date=${zonedDate(new Date(a.startsAt), tz)}`}
                        className="hover:bg-accent -mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-3"
                      >
                        <span className="font-medium tabular-nums">
                          {formatDate(a.startsAt, tz)} · {formatTime(a.startsAt, tz)}
                        </span>
                        <span>{a.service.name}</span>
                        <span className="text-muted-foreground">{a.dentist.displayName}</span>
                        <StatusPill className={cn("ms-auto", STATUS_BADGE[a.status])}>
                          {t.calendar.statuses[a.status]}
                        </StatusPill>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            ) : null}
          </Card>
          {withFollowUps ? (
            <Card>
              <CardHeader>
                <CardTitle>{t.patients.followUps}</CardTitle>
                {followUps.length === 0 ? <CardDescription>{t.patients.followUpsEmpty}</CardDescription> : null}
              </CardHeader>
              {followUps.length > 0 ? (
                <CardContent>
                  <ul className="divide-y text-sm" data-testid="patient-follow-ups">
                    {followUps.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                        <span className="font-medium tabular-nums">
                          {f.dueTo
                            ? t.followUps.range(formatDay(f.dueFrom, { year: undefined }), formatDay(f.dueTo))
                            : formatDay(f.dueFrom)}
                        </span>
                        <span>{f.reason}</span>
                        <span className="text-muted-foreground">
                          {[t.followUps.kinds[f.kind], f.dentist?.displayName].filter(Boolean).join(" · ")}
                        </span>
                        <StatusPill className={cn("ms-auto", FOLLOW_UP_BADGE[f.status])}>
                          {t.followUps.statuses[f.status]}
                        </StatusPill>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              ) : null}
            </Card>
          ) : null}
          <PatientTimeline patient={patient} entries={timeline} today={zonedDate(now, tz)} timeZone={tz} crm={withCrm} />
        </div>
      </div>
    </div>
  );
}
