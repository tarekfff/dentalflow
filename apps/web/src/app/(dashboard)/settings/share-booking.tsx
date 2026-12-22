"use client";

import { Download, ExternalLink } from "lucide-react";
import { toDataURL } from "qrcode";
import { QrCode, useOrigin } from "@/components/share/qr-code";
import { CopyLinkBox } from "@/components/share/share-link";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n/fr";

/** The clinic's booking page as a link to send and a QR code to show or print. */
export function ShareBooking({ slug }: { slug: string }) {
  const origin = useOrigin();
  const path = `/book/${slug}`;
  const url = origin && origin + path;

  const download = async () => {
    const link = document.createElement("a");
    link.href = await toDataURL(url, { width: 1200, margin: 4, errorCorrectionLevel: "M" });
    link.download = `qr-${slug}.png`;
    link.click();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center sm:gap-8">
      <QrCode value={url} label={t.share.qrLabel} className="w-44 max-sm:mx-auto" />
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="font-semibold">{t.share.linkTitle}</h3>
          <p className="text-muted-foreground text-sm">{t.share.linkText}</p>
          <CopyLinkBox url={url || path} />
        </div>
        <div className="flex flex-col gap-2 border-t pt-5">
          <h3 className="font-semibold">{t.share.qrTitle}</h3>
          <p className="text-muted-foreground text-sm">{t.share.qrText}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="rounded-full" onClick={download}>
              <Download />
              {t.share.download}
            </Button>
            <Button asChild variant="ghost" className="rounded-full">
              <a href={path} target="_blank" rel="noreferrer">
                <ExternalLink />
                {t.share.open}
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
