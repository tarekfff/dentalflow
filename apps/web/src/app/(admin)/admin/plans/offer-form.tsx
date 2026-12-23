"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { updateOfferSchema, type UpdateOfferInput } from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/fr";
import { saveOfferAction } from "../actions";
import { FeatureSwitches } from "./feature-switches";
import { numberOrNull, useSave } from "./use-save";

const l = t.admin.settings;

export function OfferForm({ settings }: { settings: UpdateOfferInput }) {
  const uid = useId();
  const [trialEnabled, setTrialEnabled] = useState(settings.trialEnabled);
  const [days, setDays] = useState(String(settings.trialDays));
  const [freeMonths, setFreeMonths] = useState(String(settings.yearlyFreeMonths));
  const [comingSoon, setComingSoon] = useState(settings.comingSoon);
  const form = useSave(updateOfferSchema, saveOfferAction);

  return (
    <form
      noValidate
      data-testid="edit-offer"
      className="bg-card shadow-surface grid gap-6 rounded-2xl border p-5 md:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        form.submit({
          trialEnabled,
          // Not asked while the trial is off, so it keeps its length.
          trialDays: trialEnabled ? (numberOrNull(days) ?? undefined) : settings.trialDays,
          yearlyFreeMonths: numberOrNull(freeMonths) ?? undefined,
          comingSoon,
        });
      }}
    >
      <h2 className="text-lg font-bold">{l.title}</h2>
      <FormError message={form.error} />
      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="grid gap-5">
          <div className="flex items-start justify-between gap-4">
            <label htmlFor={`${uid}-trial`} className="grid cursor-pointer gap-1 text-sm">
              <span className="font-medium">{l.trial}</span>
              <span className="text-muted-foreground">{l.trialHint}</span>
            </label>
            <Switch
              id={`${uid}-trial`}
              size="lg"
              checked={trialEnabled}
              onCheckedChange={(on) => {
                setTrialEnabled(on);
                form.touch();
              }}
            />
          </div>
          {trialEnabled ? (
            <FormField
              id={`${uid}-days`}
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              label={l.days}
              hint={l.daysHint}
              value={days}
              error={form.fields.trialDays}
              onChange={(e) => {
                setDays(e.target.value);
                form.touch();
              }}
            />
          ) : null}
          <FormField
            id={`${uid}-free`}
            type="number"
            inputMode="numeric"
            min={0}
            max={11}
            label={l.freeMonths}
            value={freeMonths}
            error={form.fields.yearlyFreeMonths}
            onChange={(e) => {
              setFreeMonths(e.target.value);
              form.touch();
            }}
          />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">{l.soon}</legend>
          <p className="text-muted-foreground mt-1 mb-1 text-sm">{l.soonHint}</p>
          <FeatureSwitches
            id={`${uid}-soon`}
            chosen={comingSoon}
            onChange={(next) => {
              setComingSoon(next);
              form.touch();
            }}
          />
        </fieldset>
      </div>
      <Button type="submit" disabled={form.pending} className="w-fit">
        {form.saved ? <Check /> : null}
        {form.saved ? t.admin.plan.saved : t.admin.plan.save}
      </Button>
    </form>
  );
}
