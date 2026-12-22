import { Logo } from "@/components/logo";

/** Patient-facing pages: no login, phone first. */
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative isolate flex min-h-svh flex-col">
      <div aria-hidden className="bg-ink absolute inset-x-0 top-0 -z-10 h-64" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-10 pb-6 sm:pt-14">{children}</main>
      <footer className="text-muted-foreground flex justify-center py-6">
        <Logo />
      </footer>
    </div>
  );
}
