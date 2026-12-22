import { t } from "@/i18n/fr";

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md text-sm font-bold">
        D
      </span>
      <span className="text-lg font-semibold tracking-tight">{t.app.name}</span>
    </span>
  );
}
