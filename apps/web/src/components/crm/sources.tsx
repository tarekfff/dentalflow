import {
  Camera,
  CircleEllipsis,
  Globe,
  HeartHandshake,
  MapPin,
  MessageCircle,
  Phone,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import type { LeadSource } from "@dentalflow/validation";
import { t } from "@/i18n/fr";

export const SOURCE_ICONS: Record<LeadSource, LucideIcon> = {
  PHONE: Phone,
  WHATSAPP: MessageCircle,
  FACEBOOK: ThumbsUp,
  INSTAGRAM: Camera,
  REFERRAL: HeartHandshake,
  WALK_IN: MapPin,
  WEBSITE: Globe,
  OTHER: CircleEllipsis,
};

export function SourceLabel({ source }: { source: LeadSource }) {
  const Icon = SOURCE_ICONS[source];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {t.crm.sources[source]}
    </span>
  );
}
