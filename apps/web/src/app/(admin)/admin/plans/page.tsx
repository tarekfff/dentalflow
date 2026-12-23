import { Suspense } from "react";
import type { Metadata } from "next";
import type { AdminOfferDto } from "@dentalflow/validation";
import { PageHeader } from "@/components/dashboard/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin";
import { apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { OfferForm } from "./offer-form";
import { PlanEditor } from "./plan-editor";

export const metadata: Metadata = { title: t.admin.tabs.plans };

export default function AdminPlansPage() {
  return (
    <>
      <PageHeader title={t.admin.tabs.plans} description={t.admin.plansSubtitle} />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Offer />
      </Suspense>
    </>
  );
}

async function Offer() {
  const { token } = await requireAdmin();
  const { plans, settings } = await apiFetch<AdminOfferDto>("/admin/offer", { token });
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {plans.map((plan) => (
          <PlanEditor key={plan.id} plan={plan} freeMonths={settings.yearlyFreeMonths} />
        ))}
      </div>
      <OfferForm settings={settings} />
    </>
  );
}
