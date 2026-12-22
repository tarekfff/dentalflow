"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FormField } from "@/components/form-field";
import { t } from "@/i18n/fr";

/** A password input with a button to check what was typed. */
export function PasswordField(props: Omit<ComponentProps<typeof FormField>, "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <FormField
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 end-0 flex w-10 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px]"
        >
          <Icon aria-hidden className="size-4" />
        </button>
      }
    />
  );
}
