import { CalendarDays, ClipboardList, LayoutDashboard, Settings, Users } from "lucide-react";
import { t } from "@/i18n/fr";

export const NAV_ITEMS = [
  { href: "/overview", label: t.nav.overview, shortLabel: t.nav.overviewShort, icon: LayoutDashboard },
  { href: "/appointments", label: t.nav.appointments, shortLabel: t.nav.appointmentsShort, icon: CalendarDays },
  { href: "/patients", label: t.nav.patients, shortLabel: t.nav.patients, icon: Users },
  { href: "/follow-ups", label: t.nav.followUps, shortLabel: t.nav.followUps, icon: ClipboardList },
  { href: "/settings", label: t.nav.settings, shortLabel: t.nav.settingsShort, icon: Settings },
] as const;

export function isActive(href: string, pathname: string | null): boolean {
  return !!pathname && (pathname === href || pathname.startsWith(`${href}/`));
}
