"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { SegmentedNav } from "@/components/segmented-nav";
import { t } from "@/i18n/fr";

const TABS = [
  { href: "/settings", label: t.setup.tabs.clinic },
  { href: "/settings/dentists", label: t.setup.tabs.dentists },
  { href: "/settings/services", label: t.setup.tabs.services },
];

export function SettingsNav() {
  return (
    <Suspense fallback={<Tabs pathname={null} />}>
      <CurrentTabs />
    </Suspense>
  );
}

function CurrentTabs() {
  return <Tabs pathname={usePathname()} />;
}

function Tabs({ pathname }: { pathname: string | null }) {
  return (
    <SegmentedNav
      label={t.settings.title}
      items={TABS.map((tab) => ({
        ...tab,
        active: tab.href === "/settings" ? pathname === tab.href : !!pathname?.startsWith(tab.href),
      }))}
    />
  );
}
