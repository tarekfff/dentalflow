import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Building2, TriangleAlert } from "lucide-react";
import {
  adminClinicsQuerySchema,
  type AdminClinicDto,
  type AdminClinicsDto,
  type AdminClinicsFilter,
  type AdminOfferDto,
  type PlanDto,
} from "@dentalflow/validation";
import { PatientsSearch } from "@/app/(dashboard)/patients/patients-search";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { PLAN_STATE_STYLE } from "@/components/plans/plan-state";
import { SegmentedNav } from "@/components/segmented-nav";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin";
import { apiFetch } from "@/lib/api";
import { formatDate, formatDay, lastDayBefore } from "@/lib/dates";
import { t } from "@/i18n/fr";
import { ClinicDialog } from "./clinic-dialog";

export const metadata: Metadata = { title: t.admin.title };

const l = t.admin;

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <PageHeader title={l.tabs.clinics} description={l.clinicsSubtitle} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Clinics searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Clinics({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const { token } = await requireAdmin();
  const parsed = adminClinicsQuerySchema.safeParse(await searchParams);
  const { q, filter, page } = parsed.success ? parsed.data : { q: undefined, filter: "all" as const, page: 1 };
  const href = (next: { filter?: AdminClinicsFilter; page?: number }) =>
    `/admin?${new URLSearchParams({
      ...(q ? { q } : {}),
      filter: next.filter ?? filter,
      page: String(next.page ?? 1),
    })}`;

  const query = new URLSearchParams({ filter, page: String(page), ...(q ? { q } : {}) });
  const [list, { plans }] = await Promise.all([
    apiFetch<AdminClinicsDto>(`/admin/clinics?${query}`, { token }),
    apiFetch<AdminOfferDto>("/admin/offer", { token }),
  ]);
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <div className="bg-card shadow-surface @container overflow-hidden rounded-2xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3 sm:px-4">
        <SegmentedNav
          label={l.tabs.clinics}
          items={(Object.keys(l.filters) as AdminClinicsFilter[]).map((x) => ({
            href: href({ filter: x }),
            label: `${l.filters[x]} ${list.counts[x]}`,
            active: x === filter,
          }))}
        />
        <PatientsSearch placeholder={l.search} />
      </div>
      {list.items.length === 0 ? (
        <EmptyState icon={Building2}>{l.empty}</EmptyState>
      ) : (
        <Table data-testid="clinics" className="table-stack">
          <TableHeader>
            <TableRow>
              <TableHead>{l.columns.clinic}</TableHead>
              <TableHead>{l.columns.plan}</TableHead>
              <TableHead>{l.columns.usage}</TableHead>
              <TableHead>{l.columns.since}</TableHead>
              <TableHead className="text-end">{l.columns.actions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.items.map((clinic) => (
              <ClinicRow key={clinic.id} clinic={clinic} plans={plans} />
            ))}
          </TableBody>
        </Table>
      )}
      {pages > 1 ? (
        <div className="text-muted-foreground flex items-center justify-end gap-2 border-t px-4 py-3 text-sm">
          <span className="me-2">{l.page(page, pages)}</span>
          {page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href({ page: page - 1 })}>{l.previous}</Link>
            </Button>
          ) : null}
          {page < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href({ page: page + 1 })}>{l.next}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ClinicRow({ clinic: c, plans }: { clinic: AdminClinicDto; plans: PlanDto[] }) {
  const plan = plans.find((p) => p.id === c.planId);
  const asked = plans.find((p) => p.id === c.requestedPlanId);
  const max = plan?.maxDentists ?? null;
  const day = c.endsAt ? formatDay(lastDayBefore(c.endsAt, c.timezone)) : null;
  return (
    <TableRow>
      <TableCell>
        <span className="grid min-w-0">
          <span className="truncate font-medium">{c.name}</span>
          <span className="text-muted-foreground truncate text-xs">{c.owner?.email ?? l.noOwner}</span>
        </span>
      </TableCell>
      <TableCell>
        <span className="grid gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{plan?.name}</span>
            <StatusPill className={PLAN_STATE_STYLE[c.state]}>{t.plans.states[c.state]}</StatusPill>
          </span>
          <span className="text-muted-foreground text-xs">
            {!day ? l.noEnd : c.state === "EXPIRED" ? l.endedOn(day) : l.until(day)}
          </span>
          {asked ? <span className="text-primary text-xs font-semibold">{l.asks(asked.name)}</span> : null}
        </span>
      </TableCell>
      <TableCell>
        <span className="grid gap-1 text-sm">
          {l.usage(c.dentists, max, c.receptionists, c.patients)}
          {max !== null && c.dentists > max ? (
            <span className="text-destructive flex items-center gap-1 text-xs font-medium">
              <TriangleAlert aria-hidden className="size-3.5" />
              {l.overLimit}
            </span>
          ) : null}
        </span>
      </TableCell>
      <TableCell className="text-muted-foreground tabular-nums">{formatDate(c.createdAt, c.timezone)}</TableCell>
      <TableCell className="text-end">
        <ClinicDialog clinic={c} plans={plans} />
      </TableCell>
    </TableRow>
  );
}
