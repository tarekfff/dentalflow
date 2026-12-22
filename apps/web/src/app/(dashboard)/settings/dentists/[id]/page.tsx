import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { AvailabilitySlot, DentistDto } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { DentistHours } from "./dentist-hours";

export const metadata: Metadata = { title: t.setup.dentists.hours };

export default function DentistHoursPage({ params }: PageProps<"/settings/dentists/[id]">) {
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground -ms-2 w-fit">
        <Link href="/settings/hours">
          <ArrowLeft className="rtl:rotate-180" />
          {t.setup.hours.back}
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Hours params={params} />
      </Suspense>
    </>
  );
}

async function Hours({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token, user } = await requireSession();
  let dentist: DentistDto;
  let slots: AvailabilitySlot[];
  let clinicHours: AvailabilitySlot[];
  try {
    [dentist, slots, clinicHours] = await Promise.all([
      apiFetch<DentistDto>(`/dentists/${encodeURIComponent(id)}`, { token }),
      apiFetch<AvailabilitySlot[]>(`/dentists/${encodeURIComponent(id)}/availability`, { token }),
      apiFetch<AvailabilitySlot[]>("/organization/hours", { token }),
    ]);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const readOnly = user.role !== "OWNER" && dentist.userId !== user.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: dentist.color }} />
          {t.setup.hours.title(dentist.displayName)}
        </CardTitle>
        <CardDescription>
          {t.setup.hours.subtitle} ({user.organization.timezone}){readOnly ? ` ${t.setup.ownerOnly}` : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DentistHours dentist={dentist} own={slots} clinic={clinicHours} readOnly={readOnly} />
      </CardContent>
    </Card>
  );
}
