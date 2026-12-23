"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import type { PlanFeature } from "@dentalflow/validation";
import { Button } from "@/components/ui/button";
import { planReason, type PlanReason } from "@/lib/plan-reason";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

const l = t.plans.upgrade;

interface Upgrade {
  reason: PlanReason | null;
  /** Opens the upgrade window. */
  show: (reason: PlanReason) => void;
  close: () => void;
  /** When the plan is over, opens the window and returns true: call it before a form opens. */
  blocked: () => boolean;
  setReadOnly: (readOnly: boolean) => void;
}

const nothing = () => {};
const UpgradeContext = createContext<Upgrade>({
  reason: null,
  show: nothing,
  close: nothing,
  blocked: () => false,
  setReadOnly: nothing,
});

export const useUpgrade = () => use(UpgradeContext);

const REFRESH_AFTER_MS = 30_000;

export function UpgradeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [reason, setReason] = useState<PlanReason | null>(null);
  const [readOnly, setReadOnly] = useState(false);

  const show = useCallback(
    (next: PlanReason) => {
      setReason(next);
      // The plan or its price may have changed since this page was opened.
      router.refresh();
    },
    [router],
  );
  const close = useCallback(() => setReason(null), []);
  const blocked = useCallback(() => {
    if (readOnly) show("expired");
    return readOnly;
  }, [readOnly, show]);

  // Back on this tab after a while: the plan may have changed in the meantime.
  useEffect(() => {
    let left = 0;
    const onChange = () => {
      if (document.hidden) left = Date.now();
      else if (left > 0 && Date.now() - left > REFRESH_AFTER_MS) router.refresh();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);

  const value = useMemo(() => ({ reason, show, close, blocked, setReadOnly }), [reason, show, close, blocked]);
  return <UpgradeContext value={value}>{children}</UpgradeContext>;
}

/** Stands where an error would, and opens the window. */
export function PlanNotice({ message, reason }: { message: string; reason: PlanReason }) {
  const { show } = useUpgrade();
  useEffect(() => show(reason), [show, reason, message]);
  return (
    <div
      role="alert"
      className="bg-accent text-accent-foreground flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-3 py-2.5 text-sm font-medium"
    >
      <Lock aria-hidden className="text-primary size-4 shrink-0" />
      <span className="min-w-0 flex-1 basis-40">{reason === "expired" ? l.expiredTitle : l.locked}</span>
      <Button type="button" size="sm" onClick={() => show(reason)}>
        {l.see}
      </Button>
    </div>
  );
}

/** A one-button form whose action can be stopped by the plan. */
export function PlanForm({
  action,
  children,
}: {
  action: () => Promise<{ error?: string } | void>;
  children: ReactNode;
}) {
  const { show } = useUpgrade();
  return (
    <form
      action={async () => {
        const reason = planReason((await action())?.error);
        if (reason) show(reason);
      }}
    >
      {children}
    </form>
  );
}

/** A button for something the plan does not include. */
export function LockedButton({
  reason,
  children,
  ...props
}: { reason: PlanReason; children: ReactNode } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const { show } = useUpgrade();
  return (
    <Button type="button" {...props} onClick={() => show(reason)}>
      <Lock />
      {children}
    </Button>
  );
}

/** Takes the place of a page or a card the plan does not include. */
export function LockedFeature({
  feature,
  open = false,
  className,
}: {
  feature: PlanFeature;
  /** Opens the window at once: for a whole page someone chose to visit. */
  open?: boolean;
  className?: string;
}) {
  const { show } = useUpgrade();
  useEffect(() => {
    if (open) show(feature);
  }, [open, show, feature]);
  return (
    <section
      data-testid={`locked-${feature}`}
      className={cn(
        "bg-card shadow-surface flex flex-wrap items-center gap-x-6 gap-y-5 rounded-2xl border p-6",
        open && "md:p-10",
        className,
      )}
    >
      <span className="bg-accent text-primary flex size-12 shrink-0 items-center justify-center rounded-full">
        <Lock aria-hidden className="size-5" />
      </span>
      <div className="grid min-w-0 flex-1 basis-64 gap-1">
        <h2 className="text-lg leading-snug font-bold">{l.features[feature].title}</h2>
        <p className="text-muted-foreground text-sm">{l.features[feature].text}</p>
      </div>
      <Button type="button" onClick={() => show(feature)}>
        {l.see}
      </Button>
    </section>
  );
}
