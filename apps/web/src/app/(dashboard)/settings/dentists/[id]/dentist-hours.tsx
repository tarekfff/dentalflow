"use client";

import { useId, useState, useTransition } from "react";
import type { AvailabilitySlot, DentistDto } from "@dentalflow/validation";
import { FormError } from "@/components/form-field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/fr";
import { WeeklyHoursEditor } from "../../weekly-hours-editor";
import { followClinicHoursAction, saveAvailabilityAction } from "../actions";

/** The clinic's hours, or the dentist's own once the switch is off. */
export function DentistHours({
  dentist,
  own,
  clinic,
  readOnly,
}: {
  dentist: DentistDto;
  own: AvailabilitySlot[];
  clinic: AvailabilitySlot[];
  readOnly: boolean;
}) {
  const uid = useId();
  const [follows, setFollows] = useState(!dentist.customHours);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const change = (next: boolean) => {
    setError(undefined);
    setFollows(next);
    // Their own hours only count once they are saved.
    if (!next || !dentist.customHours) return;
    startTransition(async () => {
      const result = await followClinicHoursAction(dentist.id);
      if (result.ok) return;
      setFollows(false);
      setError(result.error);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <FormError message={error} />
      <div className="bg-muted flex items-center justify-between gap-4 rounded-xl px-4 py-3">
        <div className="grid gap-1">
          <Label htmlFor={`${uid}-follow`}>{t.setup.hours.follow}</Label>
          {readOnly ? null : (
            <p id={`${uid}-hint`} className="text-muted-foreground text-sm">
              {follows ? t.setup.hours.followHint : t.setup.hours.ownHint}
            </p>
          )}
        </div>
        <Switch
          id={`${uid}-follow`}
          size="lg"
          checked={follows}
          disabled={readOnly || pending}
          aria-describedby={readOnly ? undefined : `${uid}-hint`}
          onCheckedChange={change}
        />
      </div>
      <WeeklyHoursEditor
        key={follows ? "clinic" : "own"}
        save={saveAvailabilityAction.bind(null, dentist.id)}
        initial={follows ? clinic : own}
        readOnly={readOnly || follows}
      />
    </div>
  );
}
