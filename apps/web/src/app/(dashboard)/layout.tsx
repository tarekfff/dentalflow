import { Suspense } from "react";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { NavUser } from "@/components/dashboard/nav-user";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return (
    <SidebarProvider>
      <AppSidebar
        header={
          <Suspense fallback={<SidebarMenuSkeleton showIcon />}>
            <ClinicName />
          </Suspense>
        }
        footer={
          <Suspense fallback={<SidebarMenuSkeleton showIcon />}>
            <CurrentUser />
          </Suspense>
        }
      />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <span className="text-muted-foreground text-sm">{t.app.name}</span>
        </header>
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function ClinicName() {
  const { user } = await requireSession();
  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center gap-2 p-2">
        <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold">
          D
        </span>
        <div className="grid min-w-0 text-sm leading-tight group-data-[collapsible=icon]:hidden">
          <span className="truncate font-semibold" data-testid="clinic-name">
            {user.organization.name}
          </span>
          <span className="text-muted-foreground truncate text-xs">{t.app.name}</span>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

async function CurrentUser() {
  const { user } = await requireSession();
  return <NavUser name={user.name} email={user.email} role={t.roles[user.role]} />;
}
