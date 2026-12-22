"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { acceptInvitationSchema } from "@dentalflow/validation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/form-field";
import { PasswordField } from "@/components/password-field";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { acceptInvitationAction } from "../../actions";

// A new person must give a name; an existing account only confirms its password.
const newAccountSchema = acceptInvitationSchema.extend({
  name: acceptInvitationSchema.shape.name.unwrap(),
});

type AcceptValues = z.input<typeof acceptInvitationSchema>;

export function AcceptInvitationForm({
  token,
  hasAccount,
  name,
}: {
  token: string;
  hasAccount: boolean;
  /** Filled in when the clinic already made their dentist profile. */
  name: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const form = useForm<AcceptValues>({
    resolver: zodResolver(hasAccount ? acceptInvitationSchema : newAccountSchema, zodFormOptions),
    defaultValues: { token, password: "", ...(hasAccount ? {} : { name }) },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await acceptInvitationAction(values);
      setError(result?.error);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5">
      <FormError message={error} />
      {hasAccount ? (
        <p className="text-muted-foreground text-sm">{t.auth.inviteExistingAccount}</p>
      ) : (
        <FormField id="name" autoComplete="name" label={t.auth.name} error={errors.name} {...form.register("name")} />
      )}
      <PasswordField
        id="password"
        autoComplete={hasAccount ? "current-password" : "new-password"}
        label={t.auth.password}
        hint={hasAccount ? undefined : t.auth.passwordHint}
        error={errors.password}
        {...form.register("password")}
      />
      <Button type="submit" size="lg" disabled={pending} className="mt-1 w-full">
        {t.auth.acceptInvite}
      </Button>
    </form>
  );
}
