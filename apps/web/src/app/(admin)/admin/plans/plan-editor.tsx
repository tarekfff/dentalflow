"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { updatePlanSchema, yearlyPrice, type AdminOfferDto } from "@dentalflow/validation";
import { FormError, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/numbers";
import { t } from "@/i18n/fr";
import { savePlanAction } from "../actions";
import { FeatureSwitches } from "./feature-switches";
import { numberOrNull, useSave } from "./use-save";

const l = t.admin.plan;

export function PlanEditor({ plan, freeMonths }: { plan: AdminOfferDto["plans"][number]; freeMonths: number }) {
  const uid = useId();
  const [name, setName] = useState(plan.name);
  const [price, setPrice] = useState(String(plan.monthlyPrice));
  const [dentists, setDentists] = useState(String(plan.maxDentists ?? ""));
  const [receptionists, setReceptionists] = useState(String(plan.maxReceptionists ?? ""));
  const [features, setFeatures] = useState(plan.features);
  const form = useSave(updatePlanSchema, savePlanAction.bind(null, plan.id));
  const monthly = Number(price);

  const field = (id: string, label: string, value: string, set: (value: string) => void) => ({
    id: `${uid}-${id}`,
    label,
    value,
    error: form.fields[id],
    onChange: (e: { target: { value: string } }) => {
      set(e.target.value);
      form.touch();
    },
  });

  return (
    <form
      noValidate
      data-testid={`edit-${plan.id}`}
      className="bg-card shadow-surface grid gap-5 rounded-2xl border p-5"
      onSubmit={(event) => {
        event.preventDefault();
        form.submit({
          name,
          monthlyPrice: numberOrNull(price) ?? undefined,
          maxDentists: numberOrNull(dentists),
          maxReceptionists: numberOrNull(receptionists),
          features,
        });
      }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">{plan.name}</h2>
        <span className="text-muted-foreground text-sm">{l.clinics(plan.clinics)}</span>
      </div>
      <FormError message={form.error} />
      <FormField {...field("name", l.name, name, setName)} maxLength={40} />
      <FormField
        {...field("monthlyPrice", l.price, price, setPrice)}
        type="number"
        inputMode="numeric"
        min={0}
        step={100}
        hint={
          price && monthly >= 0 ? l.yearly(formatMoney(yearlyPrice({ monthlyPrice: monthly }, freeMonths))) : undefined
        }
      />
      <FormField
        {...field("maxDentists", l.maxDentists, dentists, setDentists)}
        type="number"
        inputMode="numeric"
        min={1}
        placeholder={l.unlimited}
        hint={l.limitHint}
      />
      <FormField
        {...field("maxReceptionists", l.maxReceptionists, receptionists, setReceptionists)}
        type="number"
        inputMode="numeric"
        min={1}
        placeholder={l.unlimited}
        hint={l.limitHint}
      />
      <fieldset>
        <legend className="text-sm font-medium">{l.features}</legend>
        <p className="text-muted-foreground mt-1 mb-1 text-sm">{l.always}</p>
        <FeatureSwitches
          id={uid}
          chosen={features}
          onChange={(next) => {
            setFeatures(next);
            form.touch();
          }}
        />
      </fieldset>
      <Button type="submit" disabled={form.pending}>
        {form.saved ? <Check /> : null}
        {form.saved ? l.saved : l.save}
      </Button>
    </form>
  );
}
