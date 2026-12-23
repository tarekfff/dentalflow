import { z } from 'zod';
import { phoneSchema } from './patients';

/** The clinic's own number, to link by code instead of by QR code. */
export const whatsappPairingSchema = z.object({ phone: phoneSchema });
export type WhatsappPairingInput = z.input<typeof whatsappPairingSchema>;
export type WhatsappPairingValues = z.output<typeof whatsappPairingSchema>;

export interface WhatsappStatusDto {
  /** False when this server has no WhatsApp gateway set up. */
  available: boolean;
  /**
   * OFF: not in use. LINKING: the owner is scanning or typing the code.
   * RECONNECTING: out for the moment, comes back alone. LOST: the owner has to link again.
   */
  state: 'OFF' | 'LINKING' | 'CONNECTED' | 'RECONNECTING' | 'LOST';
  phone: string | null;
  displayName: string | null;
  linkedAt: string | null;
  lostAt: string | null;
  /** Messages waiting to be sent. */
  waiting: number;
  /** The last try to link failed. */
  failed: boolean;
}

/** While linking: the QR code to scan, when WhatsApp has given one. */
export interface WhatsappLinkDto extends WhatsappStatusDto {
  /** PNG data URL. It changes every few seconds. */
  qrCode: string | null;
}

export interface WhatsappPairingCodeDto {
  /** Eight characters to type in WhatsApp on the phone. */
  code: string;
}
