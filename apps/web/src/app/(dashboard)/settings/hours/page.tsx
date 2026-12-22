import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import type { AvailabilitySlot, DentistDto } from "@dentalflow/validation";
import { PersonAvatar } from "@/components/person-avatar";
import { StatusPill } from "@/components/status-pill";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { saveClinicHoursAction } from "../dentists/actions";
import { WeeklyHoursEditor } from "../weekly-hours-editor";

export const metadata: Metadata = { title: t.setup.tabs.hours };

/** Shown until the clinic saves its own: Sunday to Thursday, 9:00-12:00 and 13:00-17:00. */
const EXAMPLE: AvailabilitySlot[] = [7, 1, 2, 3, 4].flatMap((weekday) => [
  { weekday, startMinute: 9 * 60, endMinute: 12 * 60 },
  { weekday, startMinute: 13 * 60, endMinute: 17 * 60 },
]);

export default function HoursPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Hours />
    </Suspense>
  );
}

async function Hours() {
  const { token, user } = await requireSession();
  const isOwner = user.role === "OWNER";
  const [clinic, allDentists] = await Promise.all([
    apiFetch<AvailabilitySlot[]>("/organization/hours", { token }),
    apiFetch<DentistDto[]>("/dentists", { token }),
  ]);
  const dentists = allDentists.filter((d) => d.active);
  const example = isOwner && clinic.length === 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{t.setup.hours.clinicTitle}</CardTitle>
          <CardDescription>{t.setup.hours.clinicSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
          {example ? (
            <p className="bg-accent text-accent-foreground flex gap-2.5 rounded-xl px-4 py-3 text-sm">
              <Info aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
              {t.setup.hours.example}
            </p>
          ) : null}
          <WeeklyHoursEditor save={saveClinicHoursAction} initial={example ? EXAMPLE : clinic} readOnly={!isOwner} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.setup.hours.dentistsTitle}</CardTitle>
          <CardDescription>{isOwner ? t.setup.hours.dentistsSubtitle : t.setup.hours.ownOnly}</CardDescription>
        </CardHeader>
        <CardContent>
          {dentists.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t.setup.dentists.empty}</p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border" data-testid="dentist-hours">
              {dentists.map((d) => {
                const missing = !d.customHours && clinic.length === 0;
                return (
                  <li key={d.id}>
                    <Link
                      href={`/settings/dentists/${d.id}`}
                      className="hover:bg-muted focus-visible:ring-ring/50 flex items-center gap-3 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                    >
                      <PersonAvatar name={d.displayName} color={d.color} />
                      <span className="grid min-w-0 flex-1 gap-1.5">
                        <span className="truncate text-sm font-medium">{d.displayName}</span>
                        <StatusPill
                          className={cn(
                            missing
                              ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                              : d.customHours
                                ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200"
                                : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
                          )}
                        >
                          {missing
                            ? t.setup.hours.none
                            : d.customHours
                              ? t.setup.hours.hasOwn
                              : t.setup.hours.followsClinic}
                        </StatusPill>
                      </span>
                      <span className="text-primary flex shrink-0 items-center gap-1 text-sm font-medium">
                        <span className="max-sm:sr-only">
                          {isOwner || d.userId === user.id
                            ? d.customHours
                              ? t.setup.edit
                              : t.setup.hours.customize
                            : t.setup.hours.see}
                        </span>
                        <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
