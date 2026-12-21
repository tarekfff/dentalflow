"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createInvitationSchema } from "@dentalflow/validation";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError, FormField } from "@/components/form-field";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { inviteAction, type InviteState } from "./actions";

type InviteValues = z.input<typeof createInvitationSchema>;

export function InviteForm() {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<InviteState>({});
  const [copied, setCopied] = useState(false);
  const form = useForm<InviteValues>({
    resolver: zodResolver(createInvitationSchema, zodFormOptions),
    defaultValues: { email: "", role: "RECEPTIONIST" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await inviteAction(values);
      setState(result);
      setCopied(false);
      if (result.link) form.reset({ email: "", role: values.role });
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={state.error} />
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-start">
        <FormField
          id="invite-email"
          type="email"
          label={t.auth.email}
          error={errors.email}
          {...form.register("email")}
        />
        <div className="grid gap-2">
          <Label htmlFor="invite-role">{t.settings.role}</Label>
          <select
            id="invite-role"
            className="border-input focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
            {...form.register("role")}
          >
            <option value="RECEPTIONIST">{t.roles.RECEPTIONIST}</option>
            <option value="DENTIST">{t.roles.DENTIST}</option>
          </select>
        </div>
        <Button type="submit" disabled={pending} className="sm:mt-[22px]">
          {t.settings.sendInvite}
        </Button>
      </div>
      {state.link ? (
        <div className="bg-muted grid gap-2 rounded-md p-3 text-sm" role="status">
          <p>{t.settings.inviteSent}</p>
          <div className="flex gap-2">
            <Input readOnly value={state.link} data-testid="invite-link" className="bg-background" />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(state.link!);
                setCopied(true);
              }}
            >
              {copied ? t.settings.copied : t.settings.copy}
            </Button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
