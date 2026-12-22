import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  children,
  action,
}: {
  icon: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="bg-accent text-primary flex size-12 items-center justify-center rounded-2xl">
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="text-muted-foreground max-w-sm text-sm">{children}</p>
      {action}
    </div>
  );
}
