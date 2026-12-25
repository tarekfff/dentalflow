import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { StockItemDto } from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { LockedFeature } from "@/components/plans/upgrade";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { CountForm } from "./count-form";

export const metadata: Metadata = { title: t.stock.countTitle };

export default function CountPage() {
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="text-muted-foreground -ms-2 w-fit">
        <Link href="/stock">
          <ArrowLeft className="rtl:rotate-180" />
          {t.stock.back}
        </Link>
      </Button>
      <PageHeader title={t.stock.countTitle} description={t.stock.countSubtitle} />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
        <Count />
      </Suspense>
    </>
  );
}

async function Count() {
  const { token, user } = await requireSession();
  if (!user.plan.features.includes("STOCK")) return <LockedFeature feature="STOCK" open />;
  return <CountForm items={await apiFetch<StockItemDto[]>("/stock/items", { token })} />;
}
