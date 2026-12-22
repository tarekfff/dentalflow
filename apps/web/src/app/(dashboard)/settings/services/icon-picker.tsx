"use client";

import { useId } from "react";
import { SERVICE_ICONS, type ServiceIconKey } from "@dentalflow/validation";
import { iconFromName, serviceLook } from "@/components/services/service-look";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/fr";

/** Every icon of the set. Until the owner picks one (null), the treatment's name decides. */
export function IconPicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: ServiceIconKey | null;
  onChange: (icon: ServiceIconKey | null) => void;
}) {
  const id = useId();
  const shown = value ?? iconFromName(name);
  return (
    <fieldset className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <legend className="contents">
          <span className="text-sm font-medium">{t.setup.services.icon}</span>
        </legend>
        <Label htmlFor={`${id}-auto`} className="text-muted-foreground font-normal">
          {t.setup.services.iconAuto}
          <Switch
            id={`${id}-auto`}
            checked={value === null}
            onCheckedChange={(auto) => onChange(auto ? null : shown)}
          />
        </Label>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1">
        {SERVICE_ICONS.map((key) => {
          const { Icon, ground } = serviceLook({ name: "", icon: key });
          return (
            <label
              key={key}
              className={cn(
                "has-focus-visible:ring-ring/50 hover:bg-muted grid cursor-pointer justify-items-center gap-1 rounded-xl border border-transparent px-0.5 py-2 text-center has-focus-visible:ring-[3px]",
                shown === key && "border-primary bg-accent hover:bg-accent",
              )}
            >
              <input
                type="radio"
                name={`${id}-icon`}
                className="sr-only"
                checked={shown === key}
                // A click on the icon found from the name keeps it, whatever the name becomes.
                onClick={() => onChange(key)}
                onChange={() => onChange(key)}
              />
              <span
                className="flex size-11 items-center justify-center rounded-full"
                style={{ backgroundColor: ground }}
              >
                <Icon className="size-7.5" />
              </span>
              <span className="w-full truncate text-[0.6875rem] leading-tight">{t.setup.services.icons[key]}</span>
            </label>
          );
        })}
      </div>
      <p className="text-muted-foreground text-sm">{t.setup.services.iconHint}</p>
    </fieldset>
  );
}
