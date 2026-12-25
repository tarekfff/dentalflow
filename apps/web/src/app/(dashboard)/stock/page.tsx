import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, PackageOpen, Plus } from "lucide-react";
import type {
  StockItemDto,
  StockOrderDto,
  StockSummaryDto,
  SupplierDto,
  TreatmentSuppliesDto,
} from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { EmptyState } from "@/components/empty-state";
import { LockedFeature } from "@/components/plans/upgrade";
import { SegmentedNav } from "@/components/segmented-nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/numbers";
import { requireSession, type Session } from "@/lib/session";
import { t } from "@/i18n/fr";
import { PatientsSearch } from "../patients/patients-search";
import { ItemDialog } from "./item-dialog";
import { ItemsTable } from "./items-table";
import { Orders } from "./orders";
import { StarterList } from "./starter-list";
import { SuppliersDialog } from "./suppliers-dialog";
import { Treatments } from "./treatments";

export const metadata: Metadata = { title: t.stock.title };

const TABS = ["products", "orders", "treatments"] as const;
const SLUGS = { products: "produits", orders: "commander", treatments: "soins" } as const;

const FILTERS = {
  all: () => true,
  order: (i: StockItemDto) => i.toOrder > 0,
  out: (i: StockItemDto) => i.level === "OUT",
  expiry: (i: StockItemDto) => i.expired > 0 || i.expiresSoonOn !== null,
} as const;
type Filter = keyof typeof FILTERS;
const FILTER_KEYS = Object.keys(FILTERS) as Filter[];

type Params = Record<string, string | string[] | undefined>;

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Stock searchParams={searchParams} />
    </Suspense>
  );
}

async function Stock({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const session = await requireSession();
  const { token, user } = session;
  if (!user.plan.features.includes("STOCK")) {
    return (
      <>
        <PageHeader title={t.stock.title} description={t.stock.subtitle} />
        <LockedFeature feature="STOCK" open />
      </>
    );
  }
  const tab = TABS.find((x) => SLUGS[x] === params.tab) ?? "products";
  const [summary, suppliers] = await Promise.all([
    apiFetch<StockSummaryDto>("/stock/summary", { token }),
    apiFetch<SupplierDto[]>("/stock/suppliers", { token }),
  ]);
  const owner = user.role === "OWNER";
  const add = (variant: "default" | "outline") => (
    <ItemDialog
      suppliers={suppliers}
      owner={owner}
      trigger={
        <Button variant={variant}>
          <Plus />
          {t.stock.add}
        </Button>
      }
    />
  );
  const started = summary.items > 0 || params.archives === "1";

  return (
    <>
      <PageHeader
        title={t.stock.title}
        description={t.stock.subtitle}
        actions={
          <>
            <SuppliersDialog suppliers={suppliers} />
            {started ? (
              <>
                <Button asChild variant="outline">
                  <Link href="/stock/count">
                    <ClipboardCheck />
                    {t.stock.count}
                  </Link>
                </Button>
                {add("default")}
              </>
            ) : null}
          </>
        }
      />
      {started ? (
        <>
          <SegmentedNav
            label={t.stock.title}
            items={TABS.map((x) => ({
              href: x === "products" ? "/stock" : `/stock?tab=${SLUGS[x]}`,
              label: t.stock.tabs[x],
              active: x === tab,
              count: x === "orders" ? summary.toOrder : undefined,
            }))}
          />
          {tab === "products" ? (
            <Products params={params} session={session} suppliers={suppliers} value={summary.value} />
          ) : tab === "orders" ? (
            <OrdersTab session={session} />
          ) : (
            <TreatmentsTab session={session} />
          )}
        </>
      ) : (
        <StarterList>
          {t.stock.starterOwn}
          {add("outline")}
        </StarterList>
      )}
    </>
  );
}

async function Products({
  params,
  session,
  suppliers,
  value,
}: {
  params: Params;
  session: Session;
  suppliers: SupplierDto[];
  value: number | null;
}) {
  const q = typeof params.q === "string" ? params.q : "";
  const archived = params.archives === "1";
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (archived) query.set("archived", "true");
  const items = await apiFetch<StockItemDto[]>(`/stock/items?${query}`, { token: session.token });
  const filter = FILTER_KEYS.find((f) => f === params.filtre) ?? "all";
  const shown = items.filter(FILTERS[filter]);
  const href = (f: Filter) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (f !== "all") next.set("filtre", f);
    return `/stock?${next}`;
  };

  return (
    <div className="bg-card shadow-surface overflow-hidden rounded-2xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-3 sm:px-4">
        {archived ? null : (
          <SegmentedNav
            label={t.stock.columns.level}
            items={FILTER_KEYS.map((f) => {
              const n = items.filter(FILTERS[f]).length;
              return { href: href(f), label: `${t.stock.filters[f]} ${n}`, active: f === filter };
            })}
          />
        )}
        <PatientsSearch placeholder={t.stock.searchPlaceholder} />
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={PackageOpen}>{q ? t.stock.noResults : t.stock.empty}</EmptyState>
      ) : (
        <ItemsTable items={shown} suppliers={suppliers} owner={session.user.role === "OWNER"} />
      )}
      <p className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-3 text-xs">
        <span>{t.stock.products(shown.length)}</span>
        {value !== null ? <span>{t.stock.value(formatMoney(value))}</span> : null}
        <Link href={archived ? "/stock" : "/stock?archives=1"} className="underline underline-offset-4">
          {archived ? t.stock.showActive : t.stock.showArchived}
        </Link>
      </p>
    </div>
  );
}

async function OrdersTab({ session: { token, user } }: { session: Session }) {
  const [items, orders] = await Promise.all([
    apiFetch<StockItemDto[]>("/stock/items", { token }),
    apiFetch<StockOrderDto[]>("/stock/orders", { token }),
  ]);
  return (
    <Orders items={items} orders={orders} clinic={user.organization.name} timeZone={user.organization.timezone} />
  );
}

async function TreatmentsTab({ session: { token } }: { session: Session }) {
  const [items, treatments] = await Promise.all([
    apiFetch<StockItemDto[]>("/stock/items", { token }),
    apiFetch<TreatmentSuppliesDto[]>("/stock/treatments", { token }),
  ]);
  return (
    <section className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="text-lg font-bold">{t.stock.treatmentsTitle}</h2>
        <p className="text-muted-foreground text-sm">{t.stock.treatmentsHint}</p>
      </div>
      {treatments.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.stock.treatmentNone}</p>
      ) : (
        <Treatments treatments={treatments} items={items} />
      )}
    </section>
  );
}
