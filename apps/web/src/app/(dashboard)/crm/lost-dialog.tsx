"use client";

import { useState, useTransition } from "react";
import { LOST_REASONS, type LeadDto } from "@dentalflow/validation";
import { FormError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { t } from "@/i18n/fr";
import { moveLeadAction } from "./actions";

/** One tap on the reason closes the request. */
export function LostDialog({ lead, onClose }: { lead: LeadDto; onClose: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t.crm.loseTitle}</DialogTitle>
          <DialogDescription>{t.crm.loseSubtitle}</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <div className="grid gap-2">
          {LOST_REASONS.map((lostReason) => (
            <Button
              key={lostReason}
              variant="outline"
              size="lg"
              className="justify-start"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await moveLeadAction(lead.id, { stage: "LOST", lostReason });
                  if (result.ok) onClose();
                  else setError(result.error);
                })
              }
            >
              {t.crm.lostReasons[lostReason]}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
