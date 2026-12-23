import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin";
import { t } from "@/i18n/fr";
import { AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <>
      <header className="bg-card border-b">
        <div className="mx-auto flex min-h-16 w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 md:px-6">
          <span className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <span className="font-display font-bold">
              {t.app.name} <span className="text-muted-foreground font-medium">{t.admin.title}</span>
            </span>
          </span>
          <AdminNav />
          <Button asChild variant="ghost" size="sm" className="ms-auto">
            <Link href="/overview">
              <ArrowLeft className="rtl:rotate-180" />
              {t.admin.back}
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] content-start gap-6 p-4 md:p-6 lg:py-8">
        {children}
      </main>
    </>
  );
}
