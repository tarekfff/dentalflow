import Link from "next/link";
import { Logo } from "@/components/logo";
import { CalendarPreview } from "@/components/landing/calendar-preview";
import { t } from "@/i18n/fr";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-card grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Link href="/" className="w-fit">
          <Logo />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</main>
      </div>
      <aside className="bg-ink text-ink-foreground relative m-3 hidden flex-col justify-between gap-12 overflow-hidden rounded-3xl pt-14 ps-14 lg:flex">
        <div className="grid max-w-lg gap-4 pe-14">
          <p className="font-display text-4xl leading-[1.12] font-bold tracking-tight text-balance">
            {t.auth.asideTitle}
          </p>
          <p className="text-ink-muted text-lg">{t.auth.asideText}</p>
        </div>
        <div className="w-[52rem]">
          <CalendarPreview className="rounded-e-none rounded-b-none border-b-0" />
        </div>
      </aside>
    </div>
  );
}
