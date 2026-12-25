import {
  CalendarDays,
  ClipboardList,
  HeartHandshake,
  LayoutDashboard,
  Package,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PlanFeature } from "@dentalflow/validation";
import { t } from "@/i18n/fr";

interface NavItem {
  href: string;
  label: string;
  /** Under the icon on phones. */
  shortLabel: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
  /** Has its own place in the bar of phones; the others are behind "Plus". */
  inBar?: boolean;
  /** Has a lock when the clinic's plan does not include it. Its page explains. */
  feature?: PlanFeature;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/overview", label: t.nav.overview, shortLabel: t.nav.overviewShort, icon: LayoutDashboard, inBar: true },
  { href: "/appointments", label: t.nav.appointments, shortLabel: t.nav.appointmentsShort, icon: CalendarDays, inBar: true },
  { href: "/patients", label: t.nav.patients, shortLabel: t.nav.patients, icon: Users, inBar: true },
  {
    href: "/follow-ups",
    label: t.nav.followUps,
    shortLabel: t.nav.followUps,
    icon: ClipboardList,
    inBar: true,
    feature: "FOLLOW_UPS",
  },
  { href: "/crm", label: t.nav.crm, shortLabel: t.nav.crm, icon: HeartHandshake, feature: "CRM" },
  { href: "/stock", label: t.nav.stock, shortLabel: t.nav.stock, icon: Package, feature: "STOCK" },
  {
    href: "/finances",
    label: t.nav.finances,
    shortLabel: t.nav.finances,
    icon: Wallet,
    ownerOnly: true,
    feature: "FINANCE",
  },
  { href: "/settings", label: t.nav.settings, shortLabel: t.nav.settingsShort, icon: Settings },
];

/** What someone sees in the menus. The pages and the API check the role too. */
export function navItems(owner: boolean): NavItem[] {
  return NAV_ITEMS.filter((item) => owner || !item.ownerOnly);
}

export function isLocked(item: NavItem, features: readonly PlanFeature[]): boolean {
  return !!item.feature && !features.includes(item.feature);
}

export function isActive(href: string, pathname: string | null): boolean {
  return !!pathname && (pathname === href || pathname.startsWith(`${href}/`));
}
