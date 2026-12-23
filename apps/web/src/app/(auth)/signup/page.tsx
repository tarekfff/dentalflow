import { Suspense } from "react";
import type { Metadata } from "next";
import type { PlanOfferDto } from "@dentalflow/validation";
import { AuthHeading } from "@/components/auth-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { SignUpForm } from "./signup-form";

export const metadata: Metadata = { title: t.auth.signupTitle };

export default function SignUpPage({ searchParams }: PageProps<"/signup">) {
  return (
    <>
      <AuthHeading title={t.auth.signupTitle}>{t.auth.signupSubtitle}</AuthHeading>
      <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const { plan } = await searchParams;
  const offer = await apiFetch<PlanOfferDto>("/public/plans").catch(() => null);
  return <SignUpForm offer={offer} chosen={typeof plan === "string" ? plan : undefined} />;
}
