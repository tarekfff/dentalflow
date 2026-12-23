"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { PLAN_FEATURES, type PlanFeature } from "@dentalflow/validation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { t } from "@/i18n/fr";
import { isActive, isLocked, navItems } from "./nav-items";

export function AppSidebar({ header, nav, footer }: { header: ReactNode; nav: ReactNode; footer: ReactNode }) {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>{header}</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>{nav}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>{footer}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

export function CurrentNavMenu({ owner, features }: { owner: boolean; features: PlanFeature[] }) {
  return <NavMenu pathname={usePathname()} owner={owner} features={features} />;
}

export function NavMenu({
  pathname,
  owner = false,
  features = PLAN_FEATURES,
}: {
  pathname: string | null;
  owner?: boolean;
  features?: readonly PlanFeature[];
}) {
  return (
    <SidebarMenu className="gap-1">
      {navItems(owner).map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
            asChild
            isActive={isActive(item.href, pathname)}
            className="data-[active=true]:[&>svg]:text-sidebar-primary h-10 gap-3 rounded-lg px-3"
            tooltip={item.label}
          >
            <Link href={item.href}>
              <item.icon />
              <span>{item.label}</span>
              {isLocked(item, features) ? (
                <Lock aria-label={t.plans.upgrade.locked} className="ms-auto size-3.5! opacity-60" />
              ) : null}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
