"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { SegmentedNav } from "@/components/segmented-nav";
import { t } from "@/i18n/fr";

const TABS = [
  { href: "/settings", label: t.setup.tabs.clinic },
  { href: "/settings/dentists", label: t.setup.tabs.dentists },
  { href: "/settings/hours", label: t.setup.tabs.hours },
  { href: "/settings/services", label: t.setup.tabs.services },
  { href: "/settings/whatsapp", label: t.setup.tabs.whatsapp },
  { href: "/settings/plan", label: t.plans.title },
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

/** The tab a page belongs to; a dentist's own page is about their hours. */
function section(pathname: string | null): string | undefined {
  if (pathname?.startsWith("/settings/dentists/")) return "/settings/hours";
  return TABS.find((tab) => tab.href === pathname)?.href;
}

function Tabs({ pathname }: { pathname: string | null }) {
  return (
    <SegmentedNav
      label={t.settings.title}
      items={TABS.map((tab) => ({
        ...tab,
        active: tab.href === section(pathname),
      }))}
    />
  );
}
