"use client";

import { useId, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { t } from "@/i18n/fr";
import { RoundIcon } from "./parts";

/**
 * The patient's choice to get WhatsApp messages, with what it needs below once it is on.
 * Shown only when the clinic has linked its WhatsApp.
 */
export function WhatsappChoice({
  on,
  disabled,
  onChange,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="bg-card shadow-surface rounded-2xl p-3.5">
      <div className="flex items-center gap-3.5">
        <RoundIcon>
          <MessageCircle />
        </RoundIcon>
        <label htmlFor={id} className="grid min-w-0 flex-1 cursor-pointer gap-0.5">
          <span className="font-semibold">{t.booking.whatsapp.title}</span>
          <span id={`${id}-hint`} className="text-muted-foreground text-sm">
            {t.booking.whatsapp.hint}
          </span>
        </label>
        <Switch
          id={id}
          size="lg"
          aria-describedby={`${id}-hint`}
          checked={on}
          disabled={disabled}
          onCheckedChange={onChange}
        />
      </div>
      {on ? (
        <div className="mt-4 grid gap-3 border-t pt-4">
          {children}
          <p className="text-muted-foreground text-sm">{t.booking.whatsapp.note}</p>
        </div>
      ) : null}
    </div>
  );
}
