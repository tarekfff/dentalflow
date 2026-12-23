import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import type { WhatsappStatusDto } from "@dentalflow/validation";
import { apiFetch } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { t } from "@/i18n/fr";

/** On every page while the clinic's WhatsApp needs its owner. */
export async function WhatsappBanner() {
  const { token, user } = await requireSession();
  const status = await apiFetch<WhatsappStatusDto>("/whatsapp", { token }).catch(() => null);
  if (status?.state !== "LOST") return null;
  return (
    <div
      role="status"
      data-testid="whatsapp-banner"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"
    >
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      <span className="font-medium">{t.whatsapp.banner}</span>
      {status.waiting > 0 ? <span>{t.whatsapp.waiting(status.waiting)}</span> : null}
      {user.role === "OWNER" ? (
        <Link href="/settings/whatsapp" className="ms-auto font-semibold underline underline-offset-4">
          {t.whatsapp.bannerOwner}
        </Link>
      ) : (
        <span className="ms-auto">{t.whatsapp.bannerStaff}</span>
      )}
    </div>
  );
}
