import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink, QrCode } from "lucide-react";
import { AppSidebar, CurrentNavMenu, NavMenu } from "@/components/dashboard/app-sidebar";
import { BottomNav, CurrentSection, QuickSearch } from "@/components/dashboard/header-tools";
import { NavUser } from "@/components/dashboard/nav-user";
import { WhatsappBanner } from "@/components/dashboard/whatsapp-banner";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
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
        nav={
          // The path and the role are only known at request time.
          <Suspense fallback={<NavMenu pathname={null} />}>
            <MainNav />
          </Suspense>
        }
        footer={
          <Suspense fallback={<SidebarMenuSkeleton showIcon />}>
            <CurrentUser />
          </Suspense>
        }
      />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 md:px-6">
          <SidebarTrigger className="-ms-1.5" />
          <Separator orientation="vertical" className="me-1.5 data-[orientation=vertical]:h-4" />
          <Suspense>
            <CurrentSection />
          </Suspense>
          <div className="ms-auto flex items-center gap-2">
            <Suspense>
              <QuickSearch />
            </Suspense>
            <Button asChild variant="ghost" size="sm" className="h-9 max-sm:hidden">
              <Link href="/settings#partager">
                <QrCode />
                {t.share.button}
              </Link>
            </Button>
            <Suspense>
              <BookingPageLink />
            </Suspense>
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-[88rem] flex-1 flex-col gap-6 p-4 pb-24 md:p-6 lg:p-8">
          <Suspense>
            <WhatsappBanner />
          </Suspense>
          {children}
        </div>
      </SidebarInset>
      <Suspense>
        <PhoneNav />
      </Suspense>
    </SidebarProvider>
  );
}

async function MainNav() {
  const { user } = await requireSession();
  return <CurrentNavMenu owner={user.role === "OWNER"} />;
}

async function PhoneNav() {
  const { user } = await requireSession();
  return <BottomNav owner={user.role === "OWNER"} />;
}

async function BookingPageLink() {
  const { user } = await requireSession();
  return (
    <Button asChild variant="outline" size="sm" className="h-9">
      <a href={`/book/${user.organization.slug}`} target="_blank" rel="noreferrer">
        <span>{t.nav.bookingPage}</span>
        <ExternalLink />
      </a>
    </Button>
  );
}

async function ClinicName() {
  const { user } = await requireSession();
  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center gap-2.5 p-2 group-data-[collapsible=icon]:p-0">
        <LogoMark className="size-8" />
        <div className="grid min-w-0 text-sm leading-tight group-data-[collapsible=icon]:hidden">
          <span className="text-sidebar-accent-foreground truncate font-semibold" data-testid="clinic-name">
            {user.organization.name}
          </span>
          <span className="truncate text-xs opacity-75">{t.app.name}</span>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

async function CurrentUser() {
  const { user } = await requireSession();
  return <NavUser name={user.name} email={user.email} role={t.roles[user.role]} />;
}
