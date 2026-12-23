import { Suspense } from "react";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import type { WhatsappStatusDto } from "@dentalflow/validation";
import { LockedFeature } from "@/components/plans/upgrade";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";
import { WhatsappPanel } from "./whatsapp-panel";

export const metadata: Metadata = { title: t.setup.tabs.whatsapp };

export default function WhatsappPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Whatsapp />
    </Suspense>
  );
}

async function Whatsapp() {
  const { token, user } = await requireSession();
  const status = await apiFetch<WhatsappStatusDto>("/whatsapp", { token });
  // Still linked from an earlier plan: they can unlink it.
  if (!user.plan.features.includes("WHATSAPP") && status.state === "OFF") {
    return <LockedFeature feature="WHATSAPP" open />;
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{t.whatsapp.title}</CardTitle>
          <CardDescription>{t.whatsapp.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <WhatsappPanel
            // A new state from the server starts the panel afresh.
            key={status.state}
            initial={status}
            owner={user.role === "OWNER"}
            timeZone={user.organization.timezone}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t.whatsapp.messagesTitle}</CardTitle>
          <CardDescription>{t.whatsapp.messagesSubtitle}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm">
          <ul className="grid gap-2">
            {t.whatsapp.messages.map((message) => (
              <li key={message} className="flex items-center gap-2.5">
                <Check aria-hidden className="text-primary size-4 shrink-0" />
                {message}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground border-t pt-4">{t.whatsapp.channels}</p>
        </CardContent>
      </Card>
    </div>
  );
}
