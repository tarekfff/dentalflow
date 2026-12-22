import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth-heading";
import { t } from "@/i18n/fr";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: t.auth.loginTitle };

export default function LoginPage() {
  return (
    <>
      <AuthHeading title={t.auth.loginTitle}>{t.auth.loginSubtitle}</AuthHeading>

      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
