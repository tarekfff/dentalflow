/**
 * What DentalFlow needs from a WhatsApp gateway. OpenWA implements it today;
 * an adapter for Meta's official API can replace it without touching the rest.
 */
export abstract class WhatsappProvider {
  /** False when the server has no gateway set up. */
  abstract readonly configured: boolean;
  /** Finds or creates the session with this name. */
  abstract openSession(name: string): Promise<RemoteSession>;
  abstract listSessions(): Promise<RemoteSession[]>;
  abstract getSession(id: string): Promise<RemoteSession | null>;
  /** Starts connecting. Can take a minute; already started is fine. */
  abstract start(id: string): Promise<void>;
  abstract stop(id: string): Promise<void>;
  /** Unlinks the phone and removes the session. */
  abstract remove(id: string): Promise<void>;
  /** PNG data URL, or null when there is none at the moment. */
  abstract qrCode(id: string): Promise<string | null>;
  abstract pairingCode(id: string, phone: string): Promise<string>;
  /** The chat id for a phone number, or null when it is not on WhatsApp. */
  abstract findChat(id: string, phone: string): Promise<string | null>;
  /** Sends once per key, however often it is retried. */
  abstract sendText(
    id: string,
    chatId: string,
    text: string,
    key: string,
  ): Promise<void>;
}

export interface RemoteSession {
  id: string;
  status:
    | 'created'
    | 'initializing'
    | 'qr_ready'
    | 'authenticating'
    | 'ready'
    | 'disconnected'
    | 'action_required'
    | 'failed';
  phone: string | null;
  displayName: string | null;
  lastError: string | null;
  /** The gateway is working on this session now. */
  running: boolean;
}

/**
 * - unavailable: nothing was sent; try again later.
 * - limited: a sending limit was reached; try again after retryAfterMs.
 * - refused: this request will never work.
 * - unknown: the message may or may not have gone out; do not send it again.
 * - failed: an error in the gateway; a few retries may help.
 */
export type WhatsappErrorKind =
  'unavailable' | 'limited' | 'refused' | 'unknown' | 'failed';

export class WhatsappError extends Error {
  constructor(
    readonly kind: WhatsappErrorKind,
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = 'WhatsappError';
  }
}
