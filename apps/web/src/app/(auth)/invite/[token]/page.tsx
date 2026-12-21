import { Suspense } from "react";
import type { Metadata } from "next";
import type { InvitationPreviewDto } from "@dentalflow/validation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api";
import { t } from "@/i18n/fr";
import { AcceptInvitationForm } from "./accept-form";

export const metadata: Metadata = { title: t.auth.acceptInvite };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Card>
      <Suspense fallback={<CardHeader><CardDescription>…</CardDescription></CardHeader>}>
        <Invitation params={params} />
      </Suspense>
    </Card>
  );
}

async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let preview: InvitationPreviewDto;
  try {
    preview = await apiFetch<InvitationPreviewDto>(
      `/invitations/preview?token=${encodeURIComponent(token)}`,
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 410)) {
      return (
        <CardHeader>
          <CardTitle className="text-xl">{t.auth.acceptInvite}</CardTitle>
          <CardDescription>{t.auth.inviteInvalid}</CardDescription>
        </CardHeader>
      );
    }
    throw error;
  }

  return (
    <>
      <CardHeader>
        <CardTitle className="text-xl">{t.auth.inviteTitle(preview.organizationName)}</CardTitle>
        <CardDescription>
          {t.auth.inviteSubtitle(t.roles[preview.role], preview.email)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AcceptInvitationForm token={token} hasAccount={preview.hasAccount} />
      </CardContent>
    </>
  );
}
