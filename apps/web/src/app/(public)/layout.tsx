import { Logo } from "@/components/logo";

/** Patient-facing pages: no login, phone first. */
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-muted flex min-h-svh flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-5 pb-6 sm:pt-10">{children}</main>
      <footer className="text-muted-foreground flex justify-center pt-2 pb-8">
        <Logo />
      </footer>
    </div>
  );
}
