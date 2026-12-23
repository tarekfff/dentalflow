import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { zonedDate, type PublicClinicDto } from "@dentalflow/validation";
import { CalendarX2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { BookingWizard } from "./booking-wizard";

async function getClinic(slug: string): Promise<PublicClinicDto> {
  try {
    return await apiFetch<PublicClinicDto>(`/public/clinics/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<"/book/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  return { title: t.booking.title(clinic.name) };
}

export default function BookPage({ params }: PageProps<"/book/[slug]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Booking params={params} />
    </Suspense>
  );
}

async function Booking({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  if (!clinic.bookingOpen) {
    return <EmptyState icon={CalendarX2}>{t.plans.bookingClosed(clinic.name)}</EmptyState>;
  }
  return <BookingWizard clinic={clinic} today={zonedDate(new Date(), clinic.timezone)} />;
}
