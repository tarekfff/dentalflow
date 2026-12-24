import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * A current phone at its real proportions. Everything inside is laid out in the phone's own
 * points (a 402 x 874 screen), so text, buttons and margins keep the size they really have
 * there. The whole phone is then scaled: set --phone, from 0 to 1, on the element or around it.
 */
const BODY = { width: 432, height: 904 };

const BUTTON = "absolute w-1 bg-linear-to-r from-[#54585b] to-[#8d9295]";

export function Phone({
  time,
  onDark = false,
  className,
  screenClassName,
  children,
}: {
  /** In the status bar; none on a lock screen, which has its own large clock. */
  time?: string;
  /** White status bar and home line. */
  onDark?: boolean;
  className?: string;
  screenClassName?: string;
  children: ReactNode;
}) {
  return (
    <div
      dir="ltr"
      className={cn("product-ui relative shrink-0 [--phone:0.72]", className)}
      style={{ width: `calc(${BODY.width}px * var(--phone))`, height: `calc(${BODY.height}px * var(--phone))` }}
    >
      <div className="absolute top-0 left-0 origin-top-left scale-(--phone)" style={BODY}>
        {/* Action and volume buttons, then the side button. */}
        <span className={cn(BUTTON, "top-[168px] -left-[3px] h-8 rounded-l-sm")} />
        <span className={cn(BUTTON, "top-[232px] -left-[3px] h-16 rounded-l-sm")} />
        <span className={cn(BUTTON, "top-[312px] -left-[3px] h-16 rounded-l-sm")} />
        <span className={cn(BUTTON, "top-[266px] -right-[3px] h-[102px] rotate-180 rounded-l-sm")} />

        {/* Metal edge, black border, screen. */}
        <div className="shadow-raised size-full rounded-[77px] bg-linear-135 from-[#c3c7c9] via-[#6d7275] to-[#a9aeb1] p-[5px]">
          <div className="size-full rounded-[72px] bg-black p-[10px] ring-1 ring-black/60 ring-inset">
            <div
              className={cn(
                "bg-muted text-foreground relative flex size-full flex-col overflow-hidden rounded-[62px] text-base",
                screenClassName,
              )}
            >
              <div
                className={cn(
                  "relative z-10 flex h-[62px] shrink-0 items-center justify-between pr-8 pl-[52px] text-[17px] font-semibold tabular-nums",
                  onDark && "text-white",
                )}
              >
                <span>{time}</span>
                <StatusIcons />
              </div>
              <span className="absolute top-[14px] left-1/2 z-20 h-[37px] w-[126px] -translate-x-1/2 rounded-full bg-black">
                <span className="absolute top-1/2 right-[11px] size-[13px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_40%_40%,#2b3a5c,#0a0d14_65%)]" />
              </span>
              {children}
              <span
                className={cn(
                  "absolute bottom-2 left-1/2 z-20 h-[5px] w-[139px] -translate-x-1/2 rounded-full",
                  onDark ? "bg-white" : "bg-black",
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Signal, Wi-Fi and battery. */
function StatusIcons() {
  return (
    <svg viewBox="0 0 78 13" className="h-[13px]" fill="currentColor">
      <rect y="8" width="3.2" height="4.5" rx="1" />
      <rect x="4.9" y="5.700" width="3.2" height="6.800" rx="1" />
      <rect x="9.8" y="3.100" width="3.2" height="9.400" rx="1" />
      <rect x="14.7" y="0.500" width="3.2" height="12" rx="1" />
      <g fill="none" stroke="currentColor" strokeWidth="2.1">
        <path d="M24.800 4.700a11 11 0 0 1 15.400 0" />
        <path d="M27.600 7.700a7 7 0 0 1 9.800 0" />
      </g>
      <path d="m32.500 12.600 2.700-2.800a3.900 3.900 0 0 0-5.400 0Z" />
      <rect x="47.500" y="0.500" width="25" height="12" rx="3.800" fill="none" stroke="currentColor" opacity="0.4" />
      <path d="M74 4.500c1 .4 1.600 1.100 1.600 2s-.6 1.600-1.600 2Z" opacity="0.45" />
      <rect x="49" y="2" width="19" height="9" rx="2.400" />
    </svg>
  );
}
