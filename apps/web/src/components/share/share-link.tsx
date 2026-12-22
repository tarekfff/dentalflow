"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LINK_BOX } from "./link-box";
import { t } from "@/i18n/fr";

export function CopyLinkBox({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className={LINK_BOX}>
        <span dir="ltr" className="min-w-0 flex-1 truncate text-sm font-medium select-all" data-testid="share-url">
          {url.replace(/^https?:\/\//, "")}
        </span>
        <Button
          type="button"
          className="rounded-full"
          onClick={() =>
            // Browsers only allow this on https pages and localhost.
            Promise.resolve(navigator.clipboard?.writeText(url) ?? Promise.reject(new Error("no clipboard"))).then(
              () => setState("copied"),
              () => setState("failed"),
            )
          }
        >
          {state === "copied" ? <Check /> : <Copy />}
          <span aria-live="polite">{state === "copied" ? t.booking.copied : t.booking.copyLink}</span>
        </Button>
      </div>
      {state === "failed" ? <p className="text-destructive text-sm">{t.share.copyFailed}</p> : null}
    </div>
  );
}
