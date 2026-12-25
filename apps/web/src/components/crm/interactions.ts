import { MessageCircle, PhoneCall, PhoneMissed, StickyNote, type LucideIcon } from "lucide-react";
import type { InteractionKind } from "@dentalflow/validation";

export const INTERACTION_ICONS: Record<InteractionKind, LucideIcon> = {
  NOTE: StickyNote,
  CALL: PhoneCall,
  NO_ANSWER: PhoneMissed,
  WHATSAPP: MessageCircle,
};
