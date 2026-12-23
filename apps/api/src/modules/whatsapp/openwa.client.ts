import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  WhatsappError,
  WhatsappProvider,
  type RemoteSession,
} from './whatsapp-provider';

interface OpenWaSession {
  id: string;
  name: string;
  status: RemoteSession['status'];
  phone?: string | null;
  pushName?: string | null;
  lastError?: string | null;
  engineLoaded: boolean;
}

interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Answers that callers handle themselves carry their HTTP status. */
class OpenWaError extends WhatsappError {
  constructor(
    readonly status: number,
    ...rest: ConstructorParameters<typeof WhatsappError>
  ) {
    super(...rest);
  }
}

const START_TIMEOUT_MS = 120_000;
const SEND_TIMEOUT_MS = 60_000;

/** OpenWA's REST API (https://docs.open-wa.org/api-reference), version 0.41. */
@Injectable()
export class OpenWaClient extends WhatsappProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(config: ConfigService) {
    super();
    this.baseUrl = (config.get<string>('OPENWA_URL') ?? '').replace(/\/$/, '');
    this.apiKey = config.get<string>('OPENWA_API_KEY') ?? '';
  }

  get configured(): boolean {
    return this.baseUrl !== '' && this.apiKey !== '';
  }

  async openSession(name: string): Promise<RemoteSession> {
    const find = async () =>
      (
        await this.request<OpenWaSession[]>(
          'GET',
          `/sessions?name=${encodeURIComponent(name)}`,
        )
      )[0];
    const existing = await find();
    if (existing) return toRemote(existing);
    try {
      return toRemote(
        await this.request<OpenWaSession>('POST', '/sessions', {
          body: { name },
        }),
      );
    } catch (error) {
      // Created by a second click in the meantime.
      const other =
        error instanceof OpenWaError && error.status === 409
          ? await find()
          : undefined;
      if (other) return toRemote(other);
      throw error;
    }
  }

  async listSessions(): Promise<RemoteSession[]> {
    const limit = 1000;
    const all: RemoteSession[] = [];
    for (;;) {
      const page = await this.request<OpenWaSession[]>(
        'GET',
        `/sessions?limit=${limit}&offset=${all.length}`,
      );
      all.push(...page.map(toRemote));
      if (page.length < limit) return all;
    }
  }

  async getSession(id: string): Promise<RemoteSession | null> {
    try {
      return toRemote(
        await this.request<OpenWaSession>('GET', `/sessions/${id}`),
      );
    } catch (error) {
      if (error instanceof OpenWaError && error.status === 404) return null;
      throw error;
    }
  }

  async start(id: string): Promise<void> {
    try {
      await this.request('POST', `/sessions/${id}/start`, {
        timeoutMs: START_TIMEOUT_MS,
      });
    } catch (error) {
      // 400 is "already started", but also "no room for another session".
      if (error instanceof OpenWaError && error.status === 400) {
        if ((await this.getSession(id))?.running) return;
      }
      throw error;
    }
  }

  async stop(id: string): Promise<void> {
    await this.request('POST', `/sessions/${id}/stop`);
  }

  async remove(id: string): Promise<void> {
    try {
      await this.request('POST', `/sessions/${id}/logout`, {
        timeoutMs: SEND_TIMEOUT_MS,
      });
    } catch (error) {
      // Not running, or no phone linked: there is nothing to unlink.
      const nothingToUnlink =
        error instanceof OpenWaError && [400, 404, 409].includes(error.status);
      if (!nothingToUnlink) throw error;
    }
    try {
      await this.request('DELETE', `/sessions/${id}`);
    } catch (error) {
      if (!(error instanceof OpenWaError && error.status === 404)) throw error;
    }
  }

  async qrCode(id: string): Promise<string | null> {
    try {
      const { qrCode } = await this.request<{ qrCode: string }>(
        'GET',
        `/sessions/${id}/qr`,
      );
      return qrCode.startsWith('data:image/') ? qrCode : null;
    } catch (error) {
      if (error instanceof OpenWaError && [400, 404].includes(error.status))
        return null;
      throw error;
    }
  }

  async pairingCode(id: string, phone: string): Promise<string> {
    const { pairingCode } = await this.request<{ pairingCode: string }>(
      'POST',
      `/sessions/${id}/pairing-code`,
      { body: { phoneNumber: digits(phone) }, timeoutMs: SEND_TIMEOUT_MS },
    );
    return pairingCode;
  }

  async findChat(id: string, phone: string): Promise<string | null> {
    const { exists, whatsappId } = await this.request<{
      exists: boolean;
      whatsappId?: string | null;
    }>('GET', `/sessions/${id}/contacts/check/${digits(phone)}`, {
      timeoutMs: SEND_TIMEOUT_MS,
    });
    return exists ? (whatsappId ?? `${digits(phone)}@c.us`) : null;
  }

  async sendText(
    id: string,
    chatId: string,
    text: string,
    key: string,
  ): Promise<void> {
    await this.request('POST', `/sessions/${id}/messages/send-text`, {
      body: { chatId, text, linkPreview: false },
      headers: { 'Idempotency-Key': key },
      timeoutMs: SEND_TIMEOUT_MS,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    { body, headers, timeoutMs = 10_000 }: RequestOptions = {},
  ): Promise<T> {
    if (!this.configured) {
      throw new WhatsappError('unavailable', 'WhatsApp gateway is not set up');
    }
    let res: Response;
    let text: string;
    try {
      res = await fetch(`${this.baseUrl}/api${path}`, {
        method,
        headers: {
          'X-API-Key': this.apiKey,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      text = await res.text();
    } catch (error) {
      // A send that timed out is safe to repeat: it carries an Idempotency-Key.
      throw new WhatsappError(
        'unavailable',
        `WhatsApp gateway did not answer: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      throw new WhatsappError(
        'unavailable',
        `WhatsApp gateway answered ${res.status} without JSON`,
      );
    }
    if (!res.ok) throw toError(res, data);
    return data as T;
  }
}

function toError(res: Response, data: unknown): OpenWaError {
  const body = (data ?? {}) as {
    message?: unknown;
    code?: string;
    retryAfterSeconds?: number;
  };
  const detail = `${res.status} ${body.code ?? ''} ${
    typeof body.message === 'string' ? body.message : ''
  }`
    .replace(/\s+/g, ' ')
    .trim();
  const make = (kind: WhatsappError['kind'], retryAfterMs?: number) =>
    new OpenWaError(res.status, kind, detail, retryAfterMs);

  if (res.status === 429) {
    const seconds =
      body.retryAfterSeconds ?? Number(res.headers.get('retry-after'));
    return make('limited', (seconds > 0 ? seconds : 30) * 1000);
  }
  if (
    body.code === 'IDEMPOTENCY_OUTCOME_UNKNOWN' ||
    body.code === 'IDEMPOTENCY_KEY_REUSED'
  )
    return make('unknown');
  if (body.code === 'IDEMPOTENCY_KEY_IN_PROGRESS')
    return make('unavailable', 30_000);
  // A wrong API key (401, 403) is ours to fix; messages wait meanwhile.
  if ([401, 403, 404, 409, 502, 503, 504].includes(res.status))
    return make('unavailable');
  if (res.status >= 500) return make('failed');
  return make('refused');
}

function toRemote(s: OpenWaSession): RemoteSession {
  return {
    id: s.id,
    status: s.status,
    phone: s.phone ? `+${digits(s.phone)}` : null,
    displayName: s.pushName ?? null,
    lastError: s.lastError ?? null,
    running: s.engineLoaded,
  };
}

function digits(phone: string): string {
  return phone.replace(/\D/g, '');
}
