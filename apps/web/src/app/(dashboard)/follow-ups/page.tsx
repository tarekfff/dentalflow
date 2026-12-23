import { Suspense } from "react";
import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { zonedDate, type DentistDto, type FollowUpDto, type ServiceDto } from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { LockedFeature } from "@/components/plans/upgrade";
import { SegmentedNav } from "@/components/segmented-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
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
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" />}>
        <FollowUps searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function FollowUps({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const tab: Tab = TABS.find((x) => x === params.tab) ?? "due";
  const q = typeof params.q === "string" ? params.q : "";
  const { token, user } = await requireSession();
  if (!user.plan.features.includes("FOLLOW_UPS")) return <LockedFeature feature="FOLLOW_UPS" open />;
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
    <div className="bg-card shadow-surface overflow-hidden rounded-2xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3 sm:px-4">
        <SegmentedNav
          label={t.followUps.title}
          items={TABS.map((x) => ({ href: href(x), label: t.followUps.tabs[x], active: tab === x }))}
        />
        <PatientsSearch placeholder={t.followUps.searchPlaceholder} />
      </div>
      {followUps.length === 0 ? (
        <EmptyState icon={ClipboardCheck}>
          {tab === "due" ? t.followUps.emptyDue : tab === "open" ? t.followUps.emptyOpen : t.followUps.emptyDone}
        </EmptyState>
      ) : (
        <FollowUpsTable
          followUps={followUps}
          today={today}
          timeZone={timeZone}
          dentists={dentists}
          services={services}
        />
      )}
      <p className="text-muted-foreground border-t px-4 py-3 text-xs">{t.followUps.count(followUps.length)}</p>
    </div>
  );
}
