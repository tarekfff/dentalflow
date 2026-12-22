"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signUpSchema } from "@dentalflow/validation";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/form-field";
import { PasswordField } from "@/components/password-field";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { signUpAction } from "../actions";

type SignUpValues = z.input<typeof signUpSchema>;

export function SignUpForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema, zodFormOptions),
    defaultValues: { clinicName: "", name: "", email: "", password: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await signUpAction(values);
      setError(result?.error);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-5">
      <FormError message={error} />
      <FormField
        id="clinicName"
        autoComplete="organization"
        label={t.auth.clinicName}
        error={errors.clinicName}
        {...form.register("clinicName")}
      />
      <FormField id="name" autoComplete="name" label={t.auth.name} error={errors.name} {...form.register("name")} />
      <FormField
        id="email"
        type="email"
        autoComplete="email"
        label={t.auth.email}
        error={errors.email}
        {...form.register("email")}
      />
      <PasswordField
        id="password"
        autoComplete="new-password"
        label={t.auth.password}
        hint={t.auth.passwordHint}
        error={errors.password}
        {...form.register("password")}
      />
      <Button type="submit" size="lg" disabled={pending} className="mt-1 w-full">
        {t.auth.signup}
      </Button>
      <p className="text-muted-foreground text-center text-sm">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="text-primary font-medium underline-offset-4 hover:underline">
          {t.auth.login}
        </Link>
      </p>
    </form>
  );
}
