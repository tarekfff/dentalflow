"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, Search } from "lucide-react";
import type { PlanFeature } from "@dentalflow/validation";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";
import { isActive, isLocked, NAV_ITEMS, navItems } from "./nav-items";

export function CurrentSection() {
  const pathname = usePathname();
  const item = NAV_ITEMS.find((x) => isActive(x.href, pathname));
  return <span className="truncate text-sm font-medium">{item?.label ?? t.app.name}</span>;
}

/** Finds a patient from any page. The patients page has its own live search. */
export function QuickSearch() {
  const pathname = usePathname();
  if (pathname === "/patients") return null;
  return (
    <Form action="/patients" className="relative hidden w-64 lg:block" role="search">
      <Search
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
      />
      <Input
        name="q"
        type="search"
        required
        aria-label={t.nav.quickSearch}
        placeholder={t.nav.quickSearchPlaceholder}
        className="h-9 ps-9"
      />
    </Form>
  );
}

/** Phones get every section at thumb height. */
export function BottomNav({ owner, features }: { owner: boolean; features: PlanFeature[] }) {
  const pathname = usePathname();
  const items = navItems(owner);
  return (
    <nav
      aria-label={t.nav.main}
      className="bg-card/95 fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {items.map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[0.6875rem] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <span
              className={cn("relative flex h-7 w-12 items-center justify-center rounded-full", active && "bg-accent")}
            >
              <item.icon aria-hidden className="size-5" />
              {isLocked(item, features) ? (
                <Lock aria-label={t.plans.upgrade.locked} className="absolute end-1.5 top-0 size-3" />
              ) : null}
            </span>
            <span className="max-w-full truncate">{item.shortLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}
