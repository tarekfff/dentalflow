"use client";

import { usePathname } from "next/navigation";
import { SegmentedNav } from "@/components/segmented-nav";
import { t } from "@/i18n/fr";

export function AdminNav() {
  const pathname = usePathname();
  return (
    <SegmentedNav
      label={t.admin.title}
      items={[
        { href: "/admin", label: t.admin.tabs.clinics },
        { href: "/admin/plans", label: t.admin.tabs.plans },
      ].map((tab) => ({ ...tab, active: tab.href === pathname }))}
    />
  );
}
