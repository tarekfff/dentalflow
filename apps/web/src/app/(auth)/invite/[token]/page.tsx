import { Suspense } from "react";
import type { Metadata } from "next";
import type { InvitationPreviewDto } from "@dentalflow/validation";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthHeading } from "@/components/auth-heading";
import { ApiError, apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { AcceptInvitationForm } from "./accept-form";

export const metadata: Metadata = { title: t.auth.acceptInvite };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <Invitation params={params} />
      </Suspense>
    </>
  );
}

async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let preview: InvitationPreviewDto;
  try {
    preview = await apiFetch<InvitationPreviewDto>(`/invitations/preview?token=${encodeURIComponent(token)}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 410)) {
      return <AuthHeading title={t.auth.acceptInvite}>{t.auth.inviteInvalid}</AuthHeading>;
    }
    throw error;
  }

  return (
    <>
      <AuthHeading title={t.auth.inviteTitle(preview.organizationName)}>
        {t.auth.inviteSubtitle(t.roles[preview.role], preview.email)}
      </AuthHeading>

      <AcceptInvitationForm token={token} hasAccount={preview.hasAccount} name={preview.dentistName ?? ""} />
    </>
  );
}
