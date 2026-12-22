"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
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
    <nav className="flex gap-1 border-b" aria-label={t.settings.title}>
      {TABS.map((tab) => {
        const active =
          tab.href === "/settings" ? pathname === tab.href : !!pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
