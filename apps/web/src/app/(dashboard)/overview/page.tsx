import { Suspense } from "react";
import type { Metadata } from "next";
import { CalendarDays, ClipboardList, Clock, UserX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export const metadata: Metadata = { title: t.nav.overview };

const STATS = [
  { label: t.overview.todayAppointments, icon: CalendarDays },
  { label: t.overview.waiting, icon: Clock },
  { label: t.overview.followUpsDue, icon: ClipboardList },
  { label: t.overview.noShows, icon: UserX },
];

export default function OverviewPage() {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-9 w-64" />}>
        <Greeting />
      </Suspense>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STATS.map((stat) => (
          <Card key={stat.label} className="gap-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardDescription>{stat.label}</CardDescription>
              <stat.icon className="text-muted-foreground size-4" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums">0</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t.overview.upcoming}</CardTitle>
          <CardDescription>{t.overview.nothingYet}</CardDescription>
        </CardHeader>
      </Card>
    </>
  );
}

async function Greeting() {
  const { user } = await requireSession();
  return (
    <div className="grid gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">{t.overview.greeting(user.name)}</h1>
      <p className="text-muted-foreground">{t.overview.subtitle}</p>
    </div>
  );
}
