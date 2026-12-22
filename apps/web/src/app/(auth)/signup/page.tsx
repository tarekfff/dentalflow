import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth-heading";
import { t } from "@/i18n/fr";
import { SignUpForm } from "./signup-form";

export const metadata: Metadata = { title: t.auth.signupTitle };

export default function SignUpPage() {
  return (
    <>
      <AuthHeading title={t.auth.signupTitle}>{t.auth.signupSubtitle}</AuthHeading>

      <SignUpForm />
    </>
  );
}
