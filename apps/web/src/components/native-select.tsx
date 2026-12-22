import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** The browser's own select (best on phones), styled like our inputs. Its list is styled in globals.css. */
export function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<ComponentProps<"select">, "size"> & { size?: "default" | "sm" }) {
  return (
    <span className={cn("relative block", className)}>
      <select
        className={cn(
          "native-select border-input focus-visible:border-ring focus-visible:ring-ring/50 bg-card w-full cursor-pointer appearance-none truncate rounded-lg border ps-3 pe-9 shadow-xs outline-none focus-visible:ring-[3px] disabled:opacity-50",
          size === "sm" ? "h-9 text-sm" : "h-10 text-base md:text-sm",
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2"
      />
    </span>
  );
}
