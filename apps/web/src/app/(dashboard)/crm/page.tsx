import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, Inbox, Plus } from "lucide-react";
import {
  WIN_BACK_MONTHS,
  WIN_BACK_SEGMENTS,
  winBackQuerySchema,
  zonedDate,
  type CrmReportDto,
  type CrmSummaryDto,
  type DentistDto,
  type LeadDto,
  type ServiceDto,
  type WinBackDto,
} from "@dentalflow/validation";
import { parsePeriod, PeriodNav } from "@/components/charts/period";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { LockedFeature } from "@/components/plans/upgrade";
import { SegmentedNav } from "@/components/segmented-nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession, type Session } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { PatientsSearch } from "../patients/patients-search";
import { LeadBoard } from "./lead-board";
import { LeadDialog } from "./lead-dialog";
import { CrmResults } from "./results";
import { WinBackList } from "./win-back-list";

export const metadata: Metadata = { title: t.crm.title };

const TABS = ["requests", "winBack", "results"] as const;
const SLUGS = { requests: "demandes", winBack: "retour", results: "resultats" } as const;

/** A request takes weeks to become a visit, so the results start with three months. */
const RESULTS_PERIOD = "90d";

type Params = Record<string, string | string[] | undefined>;

export default function CrmPage({ searchParams }: PageProps<"/crm">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Crm searchParams={searchParams} />
    </Suspense>
  );
}

async function Crm({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const session = await requireSession();
  const { token, user } = session;
  if (!user.plan.features.includes("CRM")) {
    return (
      <>
        <PageHeader title={t.crm.title} description={t.crm.subtitle} />
        <LockedFeature feature="CRM" open />
      </>
    );
  }
  const tab = TABS.find((x) => SLUGS[x] === params.tab) ?? "requests";
  const [summary, dentists, services] = await Promise.all([
    apiFetch<CrmSummaryDto>("/crm/summary", { token }),
    apiFetch<DentistDto[]>("/dentists", { token }),
    apiFetch<ServiceDto[]>("/services", { token }),
  ]);
  const counts = { requests: summary.toAnswer, winBack: summary.winBack, results: undefined };
  const timeZone = user.organization.timezone;
  const context = {
    today: zonedDate(new Date(), timeZone),
    timeZone,
    clinic: user.organization.name,
    dentists,
    services,
  };

  return (
    <>
      <PageHeader
        title={t.crm.title}
        description={t.crm.subtitle}
        actions={
          <LeadDialog
            services={services}
            trigger={
              <Button>
                <Plus />
                {t.crm.add}
              </Button>
            }
          />
        }
      />
      <SegmentedNav
        label={t.crm.title}
        items={TABS.map((x) => ({
          href: x === "requests" ? "/crm" : `/crm?tab=${SLUGS[x]}`,
          label: t.crm.tabs[x],
          active: x === tab,
          count: counts[x],
        }))}
      />
      {tab === "requests" ? (
        <Requests params={params} session={session} context={context} />
      ) : tab === "winBack" ? (
        <WinBack params={params} session={session} context={context} />
      ) : (
        <Results params={params} session={session} />
      )}
    </>
  );
}

type Context = Omit<Parameters<typeof LeadBoard>[0], "leads" | "lost">;

async function Requests({ params, session, context }: { params: Params; session: Session; context: Context }) {
  const q = typeof params.q === "string" ? params.q : "";
  const lost = params.perdues === "1";
  const query = new URLSearchParams({ scope: lost ? "lost" : "board" });
  if (q) query.set("q", q);
  const leads = await apiFetch<LeadDto[]>(`/crm/leads?${query}`, { token: session.token });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {leads.length > 0 || q || lost ? <PatientsSearch placeholder={t.crm.searchPlaceholder} /> : null}
      {leads.length === 0 && !lost ? (
        <div className="bg-card shadow-surface rounded-2xl border">
          <EmptyState
            icon={Inbox}
            action={
              q ? undefined : (
                <LeadDialog
                  services={context.services}
                  trigger={
                    <Button>
                      <Plus />
                      {t.crm.add}
                    </Button>
                  }
                />
              )
            }
          >
            {q ? t.crm.noResults : t.crm.empty}
          </EmptyState>
        </div>
      ) : (
        <LeadBoard leads={leads} lost={lost} {...context} />
      )}
      <Link
        href={lost ? "/crm" : "/crm?perdues=1"}
        className="text-muted-foreground hover:text-foreground w-fit text-sm underline underline-offset-4"
      >
        {lost ? t.crm.showBoard : t.crm.showLost}
      </Link>
    </div>
  );
}

async function WinBack({ params, session, context }: { params: Params; session: Session; context: Context }) {
  const { user, token } = session;
  const parsed = winBackQuerySchema.safeParse({ segment: params.groupe, months: params.mois, page: params.page });
  const query = parsed.success ? parsed.data : winBackQuerySchema.parse({});
  const search = new URLSearchParams({ months: String(query.months), page: String(query.page) });
  if (query.segment) search.set("segment", query.segment);
  const list = await apiFetch<WinBackDto>(`/crm/win-back?${search}`, { token });
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));

  const href = (next: { segment?: string; months?: number; page?: number }) =>
    `/crm?${new URLSearchParams({
      tab: SLUGS.winBack,
      groupe: next.segment ?? list.segment,
      mois: String(next.months ?? query.months),
      ...(next.page ? { page: String(next.page) } : {}),
    })}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <nav aria-label={t.crm.tabs.winBack} className="grid grid-cols-3 gap-2 sm:gap-4">
        {WIN_BACK_SEGMENTS.map((segment) => {
          const active = segment === list.segment;
          return (
            <Link
              key={segment}
              href={href({ segment })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "bg-card shadow-surface focus-visible:ring-ring/50 grid content-start gap-1 rounded-2xl border p-3 outline-none focus-visible:ring-[3px] sm:p-4",
                active ? "border-primary ring-primary ring-1" : "hover:border-input",
              )}
            >
              <span className="font-display text-2xl leading-none font-bold tabular-nums sm:text-3xl">
                {list.counts[segment]}
              </span>
              <span className="text-sm leading-snug font-semibold">{t.crm.segments[segment].title}</span>
              <span className="text-muted-foreground text-xs max-sm:hidden">{t.crm.segments[segment].text}</span>
            </Link>
          );
        })}
      </nav>
      <div className="bg-card shadow-surface overflow-hidden rounded-2xl border">
        {list.segment === "INACTIVE" ? (
          <div className="flex flex-wrap items-center gap-3 border-b p-3 text-sm sm:px-4">
            <span className="text-muted-foreground">{t.crm.since}</span>
            <SegmentedNav
              label={t.crm.since}
              items={WIN_BACK_MONTHS.map((months) => ({
                href: href({ months }),
                label: t.crm.months(months),
                active: months === query.months,
              }))}
            />
          </div>
        ) : null}
        {list.items.length === 0 ? (
          <EmptyState icon={HeartHandshake}>{t.crm.winBackEmpty}</EmptyState>
        ) : null}
        <WinBackList
          key={`${list.segment}-${query.months}-${query.page}`}
          patients={list.items}
          segment={list.segment}
          withFollowUps={user.plan.features.includes("FOLLOW_UPS")}
          bookingPath={user.plan.features.includes("ONLINE_BOOKING") ? `/book/${user.organization.slug}` : null}
          {...context}
        />
        <div className="text-muted-foreground grid gap-2 border-t px-4 py-3 text-xs">
          {pages > 1 ? (
            <div className="text-foreground flex items-center gap-2 text-sm">
              <span className="me-auto">{t.patients.pageOf(query.page, pages)}</span>
              {query.page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={href({ page: query.page - 1 })}>{t.patients.previous}</Link>
                </Button>
              ) : null}
              {query.page < pages ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={href({ page: query.page + 1 })}>{t.patients.next}</Link>
                </Button>
              ) : null}
            </div>
          ) : null}
          <p>
            {t.crm.winBackNote} {list.paused > 0 ? t.crm.paused(list.paused) : null}
          </p>
        </div>
      </div>
    </div>
  );
}

async function Results({ params, session }: { params: Params; session: Session }) {
  const period = parsePeriod(params.period, RESULTS_PERIOD);
  const report = await apiFetch<CrmReportDto>(`/crm/report?period=${period}`, { token: session.token });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <PeriodNav path={`/crm?tab=${SLUGS.results}`} period={period} standard={RESULTS_PERIOD} />
      <CrmResults key={period} report={report} />
    </div>
  );
}
