import { Logo } from "@/components/logo";

/** Patient-facing pages: no login, phone first. */
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-muted/40 flex min-h-svh flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">{children}</main>
      <footer className="text-muted-foreground flex justify-center py-4 text-xs">
        <span className="flex items-center gap-1 opacity-70">
          <Logo />
        </span>
      </footer>
    </div>
  );
}
