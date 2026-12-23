"use client";

import { ChevronsUpDown, LogOut, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { PersonAvatar } from "@/components/person-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { t } from "@/i18n/fr";

export function NavUser({
  name,
  email,
  role,
  admin,
}: {
  name: string;
  email: string;
  role: string;
  /** Manages DentalFlow itself. */
  admin: boolean;
}) {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent" data-testid="user-menu">
              <PersonAvatar name={name} className="bg-sidebar-accent text-sidebar-accent-foreground size-8" />
              <div className="grid flex-1 text-start text-sm leading-tight">
                <span className="truncate text-sidebar-accent-foreground font-medium">{name}</span>
                <span className="truncate text-xs opacity-75">{role}</span>
              </div>
              <ChevronsUpDown className="ms-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="grid text-sm leading-tight">
                <span className="truncate font-medium">{name}</span>
                <span className="text-muted-foreground truncate text-xs">{email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {admin ? (
              <DropdownMenuItem asChild>
                <Link href="/admin">
                  <SlidersHorizontal />
                  {t.admin.title}
                </Link>
              </DropdownMenuItem>
            ) : null}
            <form action="/logout" method="post">
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full">
                  <LogOut />
                  {t.nav.logout}
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
