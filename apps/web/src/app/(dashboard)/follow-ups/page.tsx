import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { zonedDate, type DentistDto, type FollowUpDto, type ServiceDto } from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { PatientsSearch } from "../patients/patients-search";
import { FollowUpsTable } from "./follow-ups-table";

export const metadata: Metadata = { title: t.followUps.title };

const TABS = ["due", "open", "done"] as const;
type Tab = (typeof TABS)[number];

export default function FollowUpsPage({ searchParams }: PageProps<"/follow-ups">) {
  return (
    <>
      <PageHeader title={t.followUps.title} description={t.followUps.subtitle} />
      <Card>
        <CardContent className="grid gap-4">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <FollowUps searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function FollowUps({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const tab: Tab = TABS.find((x) => x === params.tab) ?? "due";
  const q = typeof params.q === "string" ? params.q : "";
  const { token, user } = await requireSession();
  const timeZone = user.organization.timezone;
  const today = zonedDate(new Date(), timeZone);

  const query = new URLSearchParams({ scope: tab === "done" ? "done" : "open" });
  if (tab === "due") query.set("dueBefore", today);
  if (q) query.set("q", q);
  const [followUps, dentists, services] = await Promise.all([
    apiFetch<FollowUpDto[]>(`/follow-ups?${query}`, { token }),
    apiFetch<DentistDto[]>("/dentists", { token }),
    apiFetch<ServiceDto[]>("/services", { token }),
  ]);

  const href = (next: Tab) => {
    const p = new URLSearchParams({ tab: next });
    if (q) p.set("q", q);
    return `/follow-ups?${p}`;
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex rounded-md border p-0.5" aria-label={t.followUps.title}>
          {TABS.map((x) => (
            <Link
              key={x}
              href={href(x)}
              aria-current={tab === x ? "page" : undefined}
              className={cn(
                "rounded px-3 py-1 text-sm",
                tab === x ? "bg-primary text-primary-foreground" : "hover:bg-accent",
              )}
            >
              {t.followUps.tabs[x]}
            </Link>
          ))}
        </nav>
        <PatientsSearch placeholder={t.followUps.searchPlaceholder} />
      </div>
      {followUps.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          {tab === "due" ? t.followUps.emptyDue : tab === "open" ? t.followUps.emptyOpen : t.followUps.emptyDone}
        </p>
      ) : (
        <FollowUpsTable
          followUps={followUps}
          today={today}
          timeZone={timeZone}
          dentists={dentists}
          services={services}
        />
      )}
      <p className="text-muted-foreground text-sm">{t.followUps.count(followUps.length)}</p>
    </div>
  );
}
