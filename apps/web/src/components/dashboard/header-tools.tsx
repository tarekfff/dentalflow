"use client";

import { useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, Lock, Search, type LucideIcon } from "lucide-react";
import type { PlanFeature } from "@dentalflow/validation";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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

const BAR_ITEM = "flex h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[0.6875rem] font-medium";

/** Phones get the daily sections at thumb height, and the others one tap away. */
export function BottomNav({ owner, features }: { owner: boolean; features: PlanFeature[] }) {
  const pathname = usePathname();
  // Closes by itself on the next page.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const items = navItems(owner);
  const others = items.filter((item) => !item.inBar);
  const inOthers = others.some((item) => isActive(item.href, pathname));
  return (
    <nav
      aria-label={t.nav.main}
      className="bg-card/95 fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {items
        .filter((item) => item.inBar)
        .map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(BAR_ITEM, active ? "text-primary" : "text-muted-foreground")}
            >
              <BarIcon icon={item.icon} active={active} locked={isLocked(item, features)} />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      <Sheet open={openOn !== null && openOn === pathname} onOpenChange={(open) => setOpenOn(open ? pathname : null)}>
        <SheetTrigger className={cn(BAR_ITEM, inOthers ? "text-primary" : "text-muted-foreground")}>
          <BarIcon icon={Ellipsis} active={inOthers} />
          {t.nav.more}
        </SheetTrigger>
        <SheetContent side="bottom" className="gap-2 rounded-t-3xl p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SheetTitle className="px-1 text-sm">{t.nav.moreTitle}</SheetTitle>
          <SheetDescription className="sr-only">{t.nav.main}</SheetDescription>
          <ul className="grid grid-cols-2 gap-2.5">
            {others.map((item) => {
              const active = isActive(item.href, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpenOn(null)}
                    className={cn(
                      "bg-card flex h-16 items-center gap-3 rounded-2xl border px-4 text-sm font-medium",
                      active && "border-primary text-primary",
                    )}
                  >
                    <item.icon aria-hidden className="text-primary size-5" />
                    {item.label}
                    {isLocked(item, features) ? (
                      <Lock aria-label={t.plans.upgrade.locked} className="text-muted-foreground ms-auto size-3.5" />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

function BarIcon({ icon: Icon, active, locked = false }: { icon: LucideIcon; active: boolean; locked?: boolean }) {
  return (
    <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full", active && "bg-accent")}>
      <Icon aria-hidden className="size-5" />
      {locked ? <Lock aria-label={t.plans.upgrade.locked} className="absolute end-1.5 top-0 size-3" /> : null}
    </span>
  );
}
