import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/dashboard/page-header";
import { t } from "@/i18n/fr";

export const metadata: Metadata = { title: t.nav.appointments };

export default function Page() {
  return (
    <>
      <PageHeader title={t.nav.appointments} />
      <ComingSoon description={t.comingSoon.appointments} />
    </>
  );
}
