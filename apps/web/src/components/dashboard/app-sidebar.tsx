"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
import { isActive, navItems } from "./nav-items";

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

export function CurrentNavMenu({ owner }: { owner: boolean }) {
  return <NavMenu pathname={usePathname()} owner={owner} />;
}

export function NavMenu({ pathname, owner = false }: { pathname: string | null; owner?: boolean }) {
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
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}
