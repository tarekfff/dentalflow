import { Suspense } from "react";
import type { Metadata } from "next";
import type { InvitationDto, MemberDto } from "@dentalflow/validation";
import { PersonAvatar } from "@/components/person-avatar";
import { LockedFeature } from "@/components/plans/upgrade";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { formatDate } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { revokeInvitationAction } from "./actions";
import { InviteForm } from "./invite-form";
import { ShareBooking } from "./share-booking";

export const metadata: Metadata = { title: t.settings.title };

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const { token, user } = await requireSession();
  const isOwner = user.role === "OWNER";
  const [members, invitations] = await Promise.all([
    apiFetch<MemberDto[]>("/organization/members", { token }),
    isOwner ? apiFetch<InvitationDto[]>("/invitations", { token }) : Promise.resolve([]),
  ]);
  const tz = user.organization.timezone;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{t.settings.clinic}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">{t.auth.clinicName}</dt>
            <dd>{user.organization.name}</dd>
            <dt className="text-muted-foreground">{t.settings.timezone}</dt>
            <dd>{tz}</dd>
          </dl>
        </CardContent>
      </Card>

      {user.plan.features.includes("ONLINE_BOOKING") ? (
        <Card id="partager" className="scroll-mt-6">
          <CardHeader>
            <CardTitle>{t.share.title}</CardTitle>
            <CardDescription>{t.share.subtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            <ShareBooking slug={user.organization.slug} />
          </CardContent>
        </Card>
      ) : (
        <LockedFeature feature="ONLINE_BOOKING" />
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t.settings.team}</CardTitle>
          <CardDescription>{t.settings.teamSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y" data-testid="members">
            {members.map((m) => (
              <li key={m.membershipId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <PersonAvatar name={m.name} />
                  <div className="grid min-w-0 text-sm">
                    <span className="truncate font-medium">{m.name}</span>
                    <span className="text-muted-foreground truncate">{m.email}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-muted-foreground hidden sm:inline">
                    {t.settings.joined} {formatDate(m.joinedAt, tz)}
                  </span>
                  <Badge variant="secondary">{t.roles[m.role]}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>{t.settings.inviteTitle}</CardTitle>
            <CardDescription>{t.settings.inviteSubtitle}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <InviteForm />
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t.settings.invitations}</h3>
              {invitations.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t.settings.noInvitations}</p>
              ) : (
                <ul className="divide-y" data-testid="invitations">
                  {invitations.map((inv) => (
                    <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div className="grid">
                        <span className="font-medium">{inv.email}</span>
                        <span className="text-muted-foreground">
                          {t.roles[inv.role]} · {t.settings.expires} {formatDate(inv.expiresAt, tz)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={inv.status === "pending" ? "default" : "outline"}>
                          {t.settings.status[inv.status]}
                        </Badge>
                        {inv.status === "pending" ? (
                          <form action={revokeInvitationAction.bind(null, inv.id)}>
                            <Button type="submit" variant="ghost" size="sm">
                              {t.settings.revoke}
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
