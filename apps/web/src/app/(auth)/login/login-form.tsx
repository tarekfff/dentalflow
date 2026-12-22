"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@dentalflow/validation";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormError, FormField } from "@/components/form-field";
import { zodFormOptions } from "@/lib/form-errors";
import { t } from "@/i18n/fr";
import { loginAction } from "../actions";

type LoginValues = z.input<typeof loginSchema>;

export function LoginForm() {
  const next = useSearchParams().get("next") ?? undefined;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema, zodFormOptions),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const result = await loginAction(values, next);
      setError(result?.error);
    }),
  );

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={error} />
      <FormField
        id="email"
        type="email"
        autoComplete="email"
        label={t.auth.email}
        error={errors.email}
        {...form.register("email")}
      />
      <FormField
        id="password"
        type="password"
        autoComplete="current-password"
        label={t.auth.password}
        error={errors.password}
        {...form.register("password")}
      />
      <Button type="submit" disabled={pending} className="w-full">
        {t.auth.login}
      </Button>
      <p className="text-muted-foreground text-center text-sm">
        {t.auth.noAccount}{" "}
        <Link href="/signup" className="text-foreground underline underline-offset-4">
          {t.auth.createOne}
        </Link>
      </p>
    </form>
  );
}
