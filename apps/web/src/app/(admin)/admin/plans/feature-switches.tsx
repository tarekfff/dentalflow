"use client";

import { PLAN_FEATURES, type PlanFeature } from "@dentalflow/validation";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/fr";

export function FeatureSwitches({
  id,
  chosen,
  onChange,
}: {
  id: string;
  chosen: PlanFeature[];
  onChange: (features: PlanFeature[]) => void;
}) {
  return (
    <ul className="divide-y">
      {PLAN_FEATURES.map((feature) => (
        <li key={feature} className="flex items-center justify-between gap-4 text-sm">
          <label htmlFor={`${id}-${feature}`} className="flex-1 cursor-pointer py-2.5">
            {t.admin.featureNames[feature]}
          </label>
          <Switch
            id={`${id}-${feature}`}
            checked={chosen.includes(feature)}
            onCheckedChange={(on) => onChange(on ? [...chosen, feature] : chosen.filter((f) => f !== feature))}
          />
        </li>
      ))}
    </ul>
  );
}
