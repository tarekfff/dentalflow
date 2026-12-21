import { Suspense } from "react";
import type { Metadata } from "next";
import { zonedDate, type PublicBookingDto } from "@dentalflow/validation";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { ManageBooking } from "./manage-booking";

export const metadata: Metadata = {
  title: t.booking.manageTitle,
  // The link is a secret: keep it out of search engines and referrers.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ManagePage({ params, searchParams }: PageProps<"/rdv/[token]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Manage params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Manage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  let booking: PublicBookingDto;
  try {
    booking = await apiFetch<PublicBookingDto>(`/public/bookings/${encodeURIComponent(token)}`);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
    return (
      <Card>
        <CardContent className="text-muted-foreground py-8 text-center text-sm">{t.booking.linkNotFound}</CardContent>
      </Card>
    );
  }
  return (
    <ManageBooking
      token={token}
      booking={booking}
      isNew={query.new === "1"}
      today={zonedDate(new Date(), booking.clinic.timezone)}
    />
  );
}
