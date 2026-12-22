"use client";

import { QrCode, useOrigin } from "@/components/share/qr-code";
import { t } from "@/i18n/fr";

/** The clinic in the picture is made up, so its code opens this site for whoever scans it. */
export function SiteQrCode({ className }: { className?: string }) {
  const origin = useOrigin();
  return <QrCode value={origin} label={t.share.qrLabel} className={className} />;
}
