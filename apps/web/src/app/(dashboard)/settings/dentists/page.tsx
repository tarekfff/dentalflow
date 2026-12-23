import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Clock, KeyRound, Pencil, Plus } from "lucide-react";
import type { AvailabilitySlot, DentistDto, MemberDto } from "@dentalflow/validation";
import { PersonAvatar } from "@/components/person-avatar";
import { LockedButton, PlanForm } from "@/components/plans/upgrade";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { getSubscription } from "@/lib/subscription";
import { t } from "@/i18n/fr";
import { setDentistActiveAction } from "./actions";
import { DentistDialog } from "./dentist-dialog";

export const metadata: Metadata = { title: t.setup.dentists.title };

export default function DentistsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Dentists />
    </Suspense>
  );
}

async function Dentists() {
  const { token, user } = await requireSession();
  const isOwner = user.role === "OWNER";
  const [dentists, members, clinicHours, { used }] = await Promise.all([
    apiFetch<DentistDto[]>("/dentists", { token }),
    apiFetch<MemberDto[]>("/organization/members", { token }),
    apiFetch<AvailabilitySlot[]>("/organization/hours", { token }),
    getSubscription(),
  ]);
  const { maxDentists, state } = user.plan;
  const full = state !== "EXPIRED" && maxDentists !== null && used.dentists >= maxDentists;
  const linked = new Set(dentists.map((d) => d.userId).filter(Boolean));
  const linkable = (current?: DentistDto) =>
    members.filter((m) => !linked.has(m.userId) || m.userId === current?.userId);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <CardTitle>{t.setup.dentists.title}</CardTitle>
          <CardDescription>{isOwner ? t.setup.dentists.subtitle : t.setup.ownerOnly}</CardDescription>
        </div>
        {isOwner && full ? (
          <LockedButton reason="dentists">{t.setup.dentists.add}</LockedButton>
        ) : isOwner ? (
          <DentistDialog
            accounts={user.plan.features.includes("DENTIST_ACCOUNTS")}
            clinic={user.organization.name}
            timeZone={user.organization.timezone}
            members={linkable()}
            trigger={
              <Button>
                <Plus />
                {t.setup.dentists.add}
              </Button>
            }
          />
        ) : null}
      </CardHeader>
      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {isOwner && clinicHours.length === 0 && dentists.some((d) => d.active && !d.customHours) ? (
          <div className="bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm">
            <p className="min-w-0 flex-1 basis-60">{t.setup.hours.missing}</p>
            <Button asChild size="sm">
              <Link href="/settings/hours">{t.setup.hours.set}</Link>
            </Button>
          </div>
        ) : null}
        {dentists.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t.setup.dentists.empty}</p>
        ) : (
          <div className="@container overflow-hidden rounded-xl border">
            <Table data-testid="dentists" className="table-stack">
              <TableHeader>
                <TableRow>
                  <TableHead>{t.setup.dentists.displayName}</TableHead>
                  <TableHead>{t.setup.dentists.member}</TableHead>
                  <TableHead>{t.setup.status}</TableHead>
                  <TableHead className="text-end">{t.setup.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dentists.map((d) => (
                  <TableRow key={d.id} className={d.active ? undefined : "opacity-60"}>
                    <TableCell>
                      <span className="flex items-center gap-3 font-medium">
                        <PersonAvatar name={d.displayName} color={d.color} />
                        {d.displayName}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {d.userName ??
                        (d.invited ? (
                          <span className="grid">
                            <span className="text-foreground truncate">{d.invited.email}</span>
                            <span className="text-xs">{t.setup.dentists.waiting}</span>
                          </span>
                        ) : (
                          t.setup.dentists.noAccount
                        ))}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        className={
                          d.active
                            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                            : "bg-secondary text-muted-foreground"
                        }
                      >
                        {d.active ? t.setup.active : t.setup.archived}
                      </StatusPill>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 @max-[52rem]:-ms-2 @[52rem]:flex-nowrap @[52rem]:justify-end">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/settings/dentists/${d.id}`}>
                            <Clock />
                            {t.setup.dentists.hours}
                          </Link>
                        </Button>
                        {isOwner ? (
                          <>
                            {d.userId || !d.active ? null : (
                              <DentistDialog
                                dentist={d}
                                account
                                accounts={user.plan.features.includes("DENTIST_ACCOUNTS")}
                                clinic={user.organization.name}
                                timeZone={user.organization.timezone}
                                members={linkable(d)}
                                trigger={
                                  <Button variant="ghost" size="sm" className="text-primary">
                                    <KeyRound />
                                    {d.invited ? t.setup.dentists.newLink : t.setup.dentists.createAccount}
                                  </Button>
                                }
                              />
                            )}
                            <DentistDialog
                              dentist={d}
                              accounts={user.plan.features.includes("DENTIST_ACCOUNTS")}
                              clinic={user.organization.name}
                              timeZone={user.organization.timezone}
                              members={linkable(d)}
                              trigger={
                                <Button variant="ghost" size="sm" aria-label={`${t.setup.edit} ${d.displayName}`}>
                                  <Pencil />
                                  {t.setup.edit}
                                </Button>
                              }
                            />
                            <PlanForm action={setDentistActiveAction.bind(null, d.id, !d.active)}>
                              <Button type="submit" variant="ghost" size="sm">
                                {d.active ? t.setup.archive : t.setup.restore}
                              </Button>
                            </PlanForm>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
