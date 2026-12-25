"use client";

import { useId, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { whatsappLink } from "@/lib/whatsapp-link";
import { t } from "@/i18n/fr";

const l = t.crm.message;

/** A ready message to check, then send from the clinic's own WhatsApp. */
export function MessageDialog({
  name,
  phone,
  text,
  onSent,
  onClose,
}: {
  name: string;
  phone: string;
  text: string;
  /** WhatsApp was opened: the contact is noted. */
  onSent: () => void;
  onClose: () => void;
}) {
  const uid = useId();
  const [message, setMessage] = useState(text);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{l.title(name)}</DialogTitle>
          <DialogDescription>{l.subtitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={`${uid}-message`}>{l.label}</Label>
          <Textarea
            id={`${uid}-message`}
            rows={6}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="text-muted-foreground text-sm">{l.note}</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t.setup.cancel}
          </Button>
          <Button asChild>
            <a
              href={whatsappLink(phone, message)}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                onSent();
                onClose();
              }}
            >
              <MessageCircle />
              {l.open}
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
