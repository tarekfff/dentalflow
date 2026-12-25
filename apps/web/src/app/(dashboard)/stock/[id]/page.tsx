import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { StockItemDetailDto, StockMovementKind, SupplierDto } from "@dentalflow/validation";
import { ServiceIcon } from "@/components/booking/parts";
import { LockedFeature } from "@/components/plans/upgrade";
import { StatusPill } from "@/components/status-pill";
import { LevelBadge, quantityOf, StockBar } from "@/components/stock/level";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDate, formatDay, formatTime } from "@/lib/dates";
import { formatMoney, formatNumber } from "@/lib/numbers";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { ItemActions, ThrowAwayButton } from "./item-actions";

export const metadata: Metadata = { title: t.stock.title };

const l = t.stock;

const LOT_BADGE = {
  EXPIRED: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  SOON: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
} as const;

const MOVE_COLOR: Record<StockMovementKind, string> = {
  RECEIVED: "text-primary",
  USED: "",
  LOST: "text-destructive",
  COUNTED: "text-muted-foreground",
};

export default function ProductPage({ params }: PageProps<"/stock/[id]">) {
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground -ms-2 w-fit">
        <Link href="/stock">
          <ArrowLeft className="rtl:rotate-180" />
          {l.back}
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <Product params={params} />
      </Suspense>
    </>
  );
}

async function Product({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { token, user } = await requireSession();
  if (!user.plan.features.includes("STOCK")) return <LockedFeature feature="STOCK" open />;
  let item: StockItemDetailDto;
  try {
    item = await apiFetch<StockItemDetailDto>(`/stock/items/${encodeURIComponent(id)}`, { token });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const suppliers = await apiFetch<SupplierDto[]>("/stock/suppliers", { token });
  const timeZone = user.organization.timezone;
  const facts = [
    l.categories[item.category],
    item.packSize > 1 ? l.packOf(quantityOf(item.packSize, item.unit)) : null,
    item.packPrice !== null ? formatMoney(item.packPrice) : null,
    item.supplier?.name,
  ].filter(Boolean);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid gap-1.5">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl leading-tight font-bold tracking-tight md:text-[1.75rem]">
            {item.name}
            {item.archived ? <Badge variant="outline">{t.setup.archived}</Badge> : null}
          </h1>
          <p className="text-muted-foreground text-sm">{facts.join(" · ")}</p>
        </div>
        <ItemActions item={item} suppliers={suppliers} owner={user.role === "OWNER"} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
          <Card data-testid="stock-level">
            <CardContent className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
                  {quantityOf(item.quantity, item.unit)}
                </span>
                <LevelBadge level={item.level} />
              </div>
              <StockBar item={item} />
              <ul className="text-muted-foreground grid gap-1 text-sm">
                {item.minQuantity > 0 ? <li>{l.alertAt(quantityOf(item.minQuantity, item.unit))}</li> : null}
                {item.daysLeft !== null ? (
                  <li>
                    {l.columns.lasts} {l.daysLeft(item.daysLeft)}
                  </li>
                ) : null}
                {item.onOrder > 0 ? <li>{l.onOrder(quantityOf(item.onOrder, item.unit))}</li> : null}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{l.lots}</CardTitle>
              <CardDescription>{item.lots.length === 0 ? l.lotsEmpty : l.lotsHint}</CardDescription>
            </CardHeader>
            {item.lots.length > 0 ? (
              <CardContent>
                <ul className="divide-y text-sm" data-testid="stock-lots">
                  {item.lots.map((lot) => (
                    <li key={lot.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                      <span className="grid min-w-0 flex-1 basis-40 gap-1">
                        <span className="flex flex-wrap items-center gap-2 font-medium tabular-nums">
                          {quantityOf(lot.quantity, item.unit)}
                          {lot.state === "OK" ? null : (
                            <StatusPill className={LOT_BADGE[lot.state]}>
                              {lot.state === "EXPIRED" ? l.expired : l.soon}
                            </StatusPill>
                          )}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {[
                            lot.lotNumber ? l.lot(lot.lotNumber) : null,
                            lot.expiresOn
                              ? (lot.state === "EXPIRED" ? l.expiredOn : l.expiresOn)(formatDay(lot.expiresOn))
                              : l.noExpiry,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      {lot.state === "EXPIRED" ? <ThrowAwayButton item={item} lot={lot} /> : null}
                    </li>
                  ))}
                </ul>
              </CardContent>
            ) : null}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{l.usedBy}</CardTitle>
              {item.treatments.length === 0 ? <CardDescription>{l.usedByEmpty}</CardDescription> : null}
              <CardAction>
                <Button asChild variant="ghost" size="sm" className="-me-2 -mt-1">
                  <Link href="/stock?tab=soins">{l.setTreatments}</Link>
                </Button>
              </CardAction>
            </CardHeader>
            {item.treatments.length > 0 ? (
              <CardContent>
                <ul className="grid gap-3 text-sm">
                  {item.treatments.map((s) => (
                    <li key={s.id} className="flex items-center gap-3">
                      <ServiceIcon service={s} />
                      <span className="grid gap-0.5">
                        <span className="font-medium">{s.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {l.perVisit(quantityOf(s.quantity, item.unit))}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            ) : null}
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{l.history}</CardTitle>
            {item.movements.length === 0 ? <CardDescription>{l.historyEmpty}</CardDescription> : null}
          </CardHeader>
          {item.movements.length > 0 ? (
            <CardContent>
              <ul className="divide-y text-sm" data-testid="stock-movements">
                {item.movements.map((m) => (
                  <li key={m.id} className="flex items-start gap-4 py-3">
                    <span className={cn("w-14 shrink-0 text-end font-semibold tabular-nums", MOVE_COLOR[m.kind])}>
                      {m.quantity > 0 ? "+" : "−"}
                      {formatNumber(Math.abs(m.quantity))}
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span>
                        <span className="font-medium">{l.movements[m.kind]}</span>
                        {m.visit ? (
                          <>
                            {" · "}
                            <Link href={`/patients/${m.visit.patientId}`} className="hover:underline">
                              {l.usedFor(m.visit.service, m.visit.patient)}
                            </Link>
                          </>
                        ) : null}
                        {m.note ? ` · ${m.note}` : null}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {[
                          `${formatDate(m.createdAt, timeZone)}, ${formatTime(m.createdAt, timeZone)}`,
                          m.by,
                          m.lotNumber ? l.lot(m.lotNumber) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
