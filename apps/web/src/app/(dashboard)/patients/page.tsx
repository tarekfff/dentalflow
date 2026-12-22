import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import type { PatientListDto } from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { PatientDialog } from "./patient-dialog";
import { PatientsSearch } from "./patients-search";
import { PatientsTable } from "./patients-table";

export const metadata: Metadata = { title: t.patients.title };

const PAGE_SIZE = 25;

export default function PatientsPage({ searchParams }: PageProps<"/patients">) {
  return (
    <>
      <PageHeader
        title={t.patients.title}
        description={t.patients.subtitle}
        actions={
          <PatientDialog
            trigger={
              <Button>
                <Plus />
                {t.patients.add}
              </Button>
            }
          />
        }
      />
      <Card>
        <CardContent className="grid gap-4">
          <Suspense fallback={<Skeleton className="h-9 w-full max-w-sm" />}>
            <PatientsSearch />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <PatientsList searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function PatientsList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const archived = params.archived === "true";
  const page = Math.max(1, Number(params.page) || 1);
  const { token } = await requireSession();

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) query.set("q", q);
  if (archived) query.set("archived", "true");
  const list = await apiFetch<PatientListDto>(`/patients?${query}`, { token });
  const pages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));

  const href = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (archived) next.set("archived", "true");
    if (page > 1) next.set("page", String(page));
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    const s = next.toString();
    return s ? `/patients?${s}` : "/patients";
  };

  return (
    <div className="grid gap-4">
      {list.items.length === 0 ? (
        <EmptyState icon={Users}>{q ? t.patients.noResults : t.patients.empty}</EmptyState>
      ) : (
        <PatientsTable patients={list.items} />
      )}
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>
          {t.patients.count(list.total)}
          {" · "}
          <Link
            href={href({ archived: archived ? null : "true", page: null })}
            className="text-foreground underline underline-offset-4"
          >
            {archived ? t.patients.showActive : t.patients.showArchived}
          </Link>
        </span>
        {pages > 1 ? (
          <div className="flex items-center gap-2">
            <span>{t.patients.pageOf(page, pages)}</span>
            <Button asChild variant="outline" size="sm" aria-disabled={page <= 1}>
              <Link
                href={href({ page: page > 2 ? String(page - 1) : null })}
                className={page <= 1 ? "pointer-events-none opacity-50" : undefined}
              >
                {t.patients.previous}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" aria-disabled={page >= pages}>
              <Link
                href={href({ page: String(page + 1) })}
                className={page >= pages ? "pointer-events-none opacity-50" : undefined}
              >
                {t.patients.next}
              </Link>
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
