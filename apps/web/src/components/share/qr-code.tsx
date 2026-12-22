"use client";

import { useMemo, useSyncExternalStore } from "react";
import { create } from "qrcode";
import { cn } from "@/lib/utils";

const never = () => () => undefined;

/** Address of this site, e.g. "https://dentalflow.dz". Empty while the page is rendered on the server. */
export function useOrigin(): string {
  return useSyncExternalStore(
    never,
    () => window.location.origin,
    () => "",
  );
}

/** A QR code. Always dark on white, also in dark mode, or phones can't read it. */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    if (!value) return { size: 1, path: "" };
    const { modules } = create(value, { errorCorrectionLevel: "M" });
    let d = "";
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { size: modules.size, path: d };
  }, [value]);
  return (
    <span className={cn("block aspect-square rounded-xl bg-white ring-1 ring-black/8", className)}>
      <svg
        role="img"
        aria-label={label}
        // Three empty modules on each side, so a phone finds the edges.
        viewBox={`-3 -3 ${size + 6} ${size + 6}`}
        shapeRendering="crispEdges"
        className="size-full"
      >
        <path d={path} fill="#0d2a31" />
      </svg>
    </span>
  );
}
