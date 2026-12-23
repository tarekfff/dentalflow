import { randomUUID } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * A stand-in for the OpenWA gateway: the routes DentalFlow uses, with the
 * answers its 0.41.5 openapi.json describes. No WhatsApp behind it. Tests move a
 * session with `set`; run directly (`node test/utils/fake-openwa.ts`) it listens
 * on PORT, and POST /_test/sessions/:name does the same for Playwright.
 */
export interface FakeSession {
  id: string;
  name: string;
  status: string;
  phone: string | null;
  pushName: string | null;
  lastError: string | null;
  engineLoaded: boolean;
}

interface Answer {
  status: number;
  body?: unknown;
}

export class FakeOpenWa {
  readonly sessions = new Map<string, FakeSession>();
  readonly sent: {
    sessionId: string;
    chatId: string;
    text: string;
    key: string | undefined;
  }[] = [];
  /** Numbers without WhatsApp, digits only. */
  readonly notOnWhatsapp = new Set<string>();
  /** Answers for the next sends, first in first out. */
  readonly nextSends: Answer[] = [];
  /** True: every request gets 503. */
  down = false;
  readonly apiKey: string;
  private server?: Server;

  // Node runs this file as it is, so no TypeScript-only syntax (like
  // parameter properties).
  constructor(apiKey = 'fake-openwa-key') {
    this.apiKey = apiKey;
  }

  async listen(port = 0): Promise<string> {
    this.server = createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((done) =>
      this.server!.listen(port, '127.0.0.1', done),
    );
    const address = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${address.port}`;
  }

  async close(): Promise<void> {
    this.server?.closeAllConnections();
    await new Promise((done) => this.server?.close(done));
  }

  reset(): void {
    this.sessions.clear();
    this.sent.length = 0;
    this.notOnWhatsapp.clear();
    this.nextSends.length = 0;
    this.down = false;
  }

  byName(name: string): FakeSession | undefined {
    return [...this.sessions.values()].find((s) => s.name === name);
  }

  set(name: string, change: Partial<FakeSession>): void {
    Object.assign(this.byName(name)!, change);
  }

  private async handle(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    let raw = '';
    for await (const chunk of req) raw += String(chunk);
    const body = (raw ? JSON.parse(raw) : {}) as Record<string, string>;
    const url = new URL(req.url ?? '/', 'http://fake');
    const answer = this.answer(req, url, body);
    res.writeHead(answer.status, { 'Content-Type': 'application/json' });
    res.end(answer.body === undefined ? '' : JSON.stringify(answer.body));
  }

  private answer(
    req: IncomingMessage,
    url: URL,
    body: Record<string, string>,
  ): Answer {
    const testName = /^\/_test\/sessions\/(.+)$/.exec(url.pathname)?.[1];
    if (testName) {
      this.set(testName, body as Partial<FakeSession>);
      return { status: 200, body: this.byName(testName) };
    }
    if (url.pathname === '/api/health') return { status: 200, body: {} };
    if (this.down) return error(503, 'down');
    if (req.headers['x-api-key'] !== this.apiKey)
      return error(401, 'Invalid API key');

    if (url.pathname === '/api/sessions') {
      if (req.method === 'POST') {
        if (!/^[A-Za-z0-9-]{3,50}$/.test(body.name))
          return error(400, 'Bad Request');
        if (this.byName(body.name)) return error(409, 'name already exists');
        const session: FakeSession = {
          id: randomUUID(),
          name: body.name,
          status: 'created',
          phone: null,
          pushName: null,
          lastError: null,
          engineLoaded: false,
        };
        this.sessions.set(session.id, session);
        return { status: 201, body: session };
      }
      const name = url.searchParams.get('name');
      const all = [...this.sessions.values()];
      return {
        status: 200,
        body: name ? all.filter((s) => s.name === name) : all,
      };
    }

    const [, id, action = ''] =
      /^\/api\/sessions\/([^/]+)(?:\/(.+))?$/.exec(url.pathname) ?? [];
    const session = this.sessions.get(id);
    if (!session) return error(404, 'Session not found');
    return this.sessionAnswer(session, `${req.method} ${action}`, body, req);
  }

  private sessionAnswer(
    s: FakeSession,
    route: string,
    body: Record<string, string>,
    req: IncomingMessage,
  ): Answer {
    switch (route) {
      case 'GET ':
        return { status: 200, body: s };
      case 'DELETE ':
        this.sessions.delete(s.id);
        return { status: 204 };
      case 'POST start':
        if (s.engineLoaded) return error(400, 'Session already started');
        s.engineLoaded = true;
        // A linked session comes back; a new one asks for a scan.
        s.status = s.phone ? 'ready' : 'qr_ready';
        return { status: 200, body: s };
      case 'POST stop':
        s.engineLoaded = false;
        s.status = 'disconnected';
        return { status: 200, body: s };
      case 'POST logout':
        if (!s.engineLoaded) return error(400, 'Session is not started');
        Object.assign(s, {
          engineLoaded: false,
          status: 'disconnected',
          phone: null,
        });
        return { status: 200, body: s };
      case 'GET qr':
        return s.status === 'qr_ready'
          ? { status: 200, body: { qrCode: fakeQr(s.id), status: s.status } }
          : error(400, 'QR code not ready');
      case 'POST pairing-code':
        if (!/^[0-9]{6,15}$/.test(body.phoneNumber))
          return error(400, 'Bad Request');
        return s.status === 'qr_ready'
          ? { status: 201, body: { pairingCode: 'ABCD1234', status: s.status } }
          : error(409, 'not waiting to be linked');
      case 'POST messages/send-text':
        return this.send(s, body, req.headers['idempotency-key'] as string);
    }
    const number = /^GET contacts\/check\/(\d+)$/.exec(route)?.[1];
    if (number) {
      if (!s.engineLoaded) return error(400, 'Session is not started');
      if (s.status !== 'ready') return error(409, 'engine not ready');
      const exists = !this.notOnWhatsapp.has(number);
      return {
        status: 200,
        body: { number, exists, whatsappId: exists ? `${number}@c.us` : null },
      };
    }
    return error(404, `Cannot ${route}`);
  }

  private send(
    s: FakeSession,
    { chatId, text }: Record<string, string>,
    key: string | undefined,
  ): Answer {
    if (!s.engineLoaded) return error(400, 'Session is not active');
    if (s.status !== 'ready') return error(409, 'engine not ready');
    if (!/^\S+@\S+$/.test(chatId)) return error(400, 'chatId must be a JID');
    const planned = this.nextSends.shift();
    if (planned) return planned;
    // The same key answers again without sending again.
    if (!key || !this.sent.some((m) => m.key === key))
      this.sent.push({ sessionId: s.id, chatId, text, key });
    return {
      status: 201,
      body: { messageId: `true_${chatId}_${this.sent.length}`, timestamp: 0 },
    };
  }
}

function error(statusCode: number, message: string): Answer {
  return { status: statusCode, body: { statusCode, message } };
}

/** Looks like a QR code on the page, but holds nothing. */
function fakeQr(seed: string): string {
  const size = 29;
  let state = Number.parseInt(seed.slice(0, 7), 16) || 1;
  let cells = '';
  const corner = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      state = (state * 48271) % 2147483647;
      if (!corner(x, y) && state % 2) cells += `M${x} ${y}h1v1h-1z`;
    }
  for (const [x, y] of [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ])
    cells += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${size + 4} ${size + 4}"><path fill="#fff" d="M-2-2h40v40h-40z"/><path d="${cells}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

if (process.argv[1]?.endsWith('fake-openwa.ts')) {
  const fake = new FakeOpenWa(process.env.OPENWA_API_KEY);
  void fake
    .listen(Number(process.env.PORT ?? 2785))
    .then((url) => console.log(`Fake OpenWA on ${url}`));
}
