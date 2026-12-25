"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { FormError } from "@/components/form-field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/fr";
import { setRecallOptOutAction } from "../../crm/actions";

/** Some patients do not want to be called back; the CRM then leaves them out. */
export function RecallChoice({ patientId, optOut }: { patientId: string; optOut: boolean }) {
  const id = useId();
  const [shown, setShown] = useOptimistic(optOut);
  const [error, setError] = useState<string>();
  const [, startTransition] = useTransition();
  return (
    <div className="mt-5 grid gap-2 border-t pt-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{t.crm.recall}</Label>
        <Switch
          id={id}
          checked={!shown}
          onCheckedChange={(on) =>
            startTransition(async () => {
              setShown(!on);
              setError((await setRecallOptOutAction(patientId, !on)).error);
            })
          }
        />
      </div>
      <p className="text-muted-foreground text-xs">{t.crm.recallHint}</p>
      <FormError message={error} />
    </div>
  );
}
