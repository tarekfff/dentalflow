import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma, WhatsappConnection } from '@dentalflow/database';
import type {
  WhatsappLinkDto,
  WhatsappPairingCodeDto,
  WhatsappStatusDto,
} from '@dentalflow/validation';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import {
  WhatsappError,
  WhatsappProvider,
  type RemoteSession,
} from './whatsapp-provider';
import { WhatsappQueue } from './whatsapp.queue';

/** An unfinished try to link is stopped after this: it costs the server a browser. */
const LINK_WINDOW_MS = 10 * 60_000;
/** A link that does not come back alone in this time needs the owner. */
const ALERT_AFTER_MS = 30 * 60_000;
const RESTART_EVERY_MS = 5 * 60_000;
/** Until then a status can still be the one from before the start. */
const START_GRACE_MS = 15_000;

/** Links a clinic's own WhatsApp number and follows the state of that link. */
@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);
  private readonly appUrl: string;
  private readonly restartedAt = new Map<string, number>();
  /** Null while the gateway itself is down, which is not the clinic's fault. */
  private reachableSince: number | null = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: WhatsappProvider,
    private readonly queue: WhatsappQueue,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = (
      config.get<string>('APP_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
  }

  async status(organizationId: string): Promise<WhatsappStatusDto> {
    return this.toDto(organizationId, await this.find(organizationId));
  }

  /** Starts linking. The QR code follows a few seconds later, see `link`. */
  async connect(organizationId: string): Promise<WhatsappStatusDto> {
    return this.withGateway(async () => {
      const remote = await this.provider.openSession(
        `clinic-${organizationId}`,
      );
      const linking = {
        sessionId: remote.id,
        state: 'LINKING' as const,
        linkingSince: new Date(),
        lastError: null,
      };
      const row = await this.prisma.whatsappConnection.upsert({
        where: { organizationId },
        create: { organizationId, ...linking },
        update: linking,
      });
      if (remote.status === 'ready')
        return this.toDto(organizationId, await this.apply(row, remote));

      const usable = ['initializing', 'qr_ready', 'authenticating'];
      if (remote.running && !usable.includes(remote.status))
        await this.provider.stop(remote.id);
      // Not awaited: starting takes up to a minute.
      this.provider
        .start(remote.id)
        .catch((error: unknown) => this.linkingFailed(row, error))
        .catch((error: unknown) => this.logger.error(String(error)));
      return this.toDto(organizationId, row);
    });
  }

  /** The state right now, with the QR code to scan. */
  async link(organizationId: string): Promise<WhatsappLinkDto> {
    let row = await this.find(organizationId);
    let qrCode: string | null = null;
    if (row?.linkingSince) {
      try {
        const remote = await this.provider.getSession(row.sessionId);
        row = await this.apply(row, remote);
        if (row.linkingSince && remote?.status === 'qr_ready')
          qrCode = await this.provider.qrCode(row.sessionId);
      } catch (error) {
        // The page asks again in a moment.
        if (!(error instanceof WhatsappError)) throw error;
        this.logger.warn(`Reading the link failed: ${error.message}`);
      }
    }
    return { ...(await this.toDto(organizationId, row)), qrCode };
  }

  async pairingCode(
    organizationId: string,
    phone: string,
  ): Promise<WhatsappPairingCodeDto> {
    const row = await this.find(organizationId);
    if (!row?.linkingSince)
      throw new BadRequestException('Start linking WhatsApp first');
    return this.withGateway(async () => ({
      code: await this.provider.pairingCode(row.sessionId, phone),
    }));
  }

  /** Stops a try to link. Messages that wait for a lost link keep waiting. */
  async cancelLink(organizationId: string): Promise<WhatsappStatusDto> {
    const row = await this.find(organizationId);
    if (!row?.linkingSince) return this.toDto(organizationId, row);
    const updated = await this.update(row, notLinked(row));
    this.background('stop', this.provider.stop(row.sessionId));
    return this.toDto(organizationId, updated);
  }

  /** Unlinks the phone. Messages that waited are dropped. */
  async disconnect(organizationId: string): Promise<WhatsappStatusDto> {
    const row = await this.find(organizationId);
    if (row) {
      await this.withGateway(() => this.provider.remove(row.sessionId));
      await this.prisma.whatsappConnection.deleteMany({
        where: { id: row.id },
      });
      await this.queue.discard(organizationId);
    }
    return this.status(organizationId);
  }

  /** Runs every 30 seconds: compares each clinic's link with the gateway. */
  async sync(): Promise<void> {
    if (!this.provider.configured) return;
    const rows = await this.prisma.whatsappConnection.findMany({
      where: {
        OR: [{ linkedAt: { not: null } }, { linkingSince: { not: null } }],
      },
    });
    if (rows.length === 0) return;

    let sessions: Map<string, RemoteSession>;
    try {
      sessions = new Map(
        (await this.provider.listSessions()).map((s) => [s.id, s]),
      );
    } catch (error) {
      this.reachableSince = null;
      this.logger.warn(`WhatsApp gateway: ${String(error)}`);
      await this.prisma.whatsappConnection.updateMany({
        where: { state: 'CONNECTED' },
        data: { state: 'RECONNECTING', lostAt: new Date() },
      });
      return;
    }
    this.reachableSince ??= Date.now();

    for (const row of rows) {
      try {
        const now = await this.apply(row, sessions.get(row.sessionId) ?? null);
        if (now.state === 'CONNECTED')
          await this.queue.requeueMissing(row.organizationId);
        await this.alertOwners(now);
      } catch (error) {
        this.logger.error(
          `Sync of clinic ${row.organizationId} failed: ${String(error)}`,
        );
      }
    }
  }

  // ---------- helpers ----------

  /** Moves a link to the state the gateway reports. */
  private async apply(
    row: WhatsappConnection,
    remote: RemoteSession | null,
  ): Promise<WhatsappConnection> {
    if (remote?.status === 'ready') {
      if (row.state === 'CONNECTED' && row.phone === remote.phone) return row;
      const updated = await this.update(row, {
        state: 'CONNECTED',
        phone: remote.phone,
        displayName: remote.displayName,
        linkedAt: row.linkedAt ?? new Date(),
        linkingSince: null,
        lostAt: null,
        alertedAt: null,
        lastError: null,
      });
      if (row.state !== 'CONNECTED' && updated.state === 'CONNECTED')
        await this.queue.release(row.organizationId);
      return updated;
    }

    if (row.linkingSince) {
      const age = Date.now() - row.linkingSince.getTime();
      const failed =
        !remote || (remote.status === 'failed' && age > START_GRACE_MS);
      if (!failed && age < LINK_WINDOW_MS) return row;
      if (remote) this.background('stop', this.provider.stop(remote.id));
      return this.update(row, {
        ...notLinked(row),
        lastError: failed ? (remote?.lastError ?? 'session is gone') : null,
      });
    }

    // Never linked, or already waiting for the owner.
    if (!row.linkedAt || row.state === 'LOST') return row;

    const ended =
      !remote ||
      ['created', 'qr_ready', 'failed', 'action_required'].includes(
        remote.status,
      ) ||
      (remote.status === 'disconnected' && !remote.running && !remote.phone);
    if (ended) {
      if (remote?.running)
        this.background('stop', this.provider.stop(remote.id));
      return this.update(row, {
        ...notLinked(row),
        lastError: remote?.lastError ?? null,
      });
    }
    if (remote.status === 'disconnected' && !remote.running)
      this.restart(remote.id);
    if (row.state === 'RECONNECTING') return row;
    return this.update(row, { state: 'RECONNECTING', lostAt: new Date() });
  }

  /** Writes only if nobody changed the row since it was read; returns the row as it is now. */
  private async update(
    row: WhatsappConnection,
    data: Prisma.WhatsappConnectionUpdateManyMutationInput,
  ): Promise<WhatsappConnection> {
    await this.prisma.whatsappConnection.updateMany({
      where: { id: row.id, updatedAt: row.updatedAt },
      data,
    });
    return (await this.find(row.organizationId)) ?? row;
  }

  private async linkingFailed(
    row: WhatsappConnection,
    error: unknown,
  ): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Linking ${row.sessionId} did not start: ${message}`);
    await this.prisma.whatsappConnection.updateMany({
      where: { id: row.id, linkingSince: row.linkingSince },
      data: { ...notLinked(row), lastError: message },
    });
  }

  private restart(sessionId: string): void {
    const last = this.restartedAt.get(sessionId) ?? 0;
    if (Date.now() - last < RESTART_EVERY_MS) return;
    this.restartedAt.set(sessionId, Date.now());
    this.background('restart', this.provider.start(sessionId));
  }

  /** One e-mail per outage, when it will not end by itself. */
  private async alertOwners(row: WhatsappConnection): Promise<void> {
    if (!row.linkedAt || row.linkingSince || row.alertedAt || !row.lostAt)
      return;
    const since = Math.max(row.lostAt.getTime(), this.reachableSince ?? 0);
    const needsOwner =
      row.state === 'LOST' ||
      (row.state === 'RECONNECTING' && Date.now() - since > ALERT_AFTER_MS);
    if (!needsOwner) return;

    const { count } = await this.prisma.whatsappConnection.updateMany({
      where: { id: row.id, alertedAt: null },
      data: { alertedAt: new Date() },
    });
    if (count === 0) return;
    const org = await this.prisma.organization.findUniqueOrThrow({
      where: { id: row.organizationId },
      select: {
        name: true,
        memberships: {
          where: { role: 'OWNER' },
          select: { user: { select: { email: true, name: true } } },
        },
      },
    });
    let sent = 0;
    for (const { user } of org.memberships) {
      try {
        await this.mail.send({
          to: user.email,
          subject: `WhatsApp est déconnecté · ${org.name}`,
          text: [
            `Bonjour ${user.name},`,
            '',
            `Le WhatsApp de ${org.name} n'est plus connecté à DentalFlow.`,
            'Les messages WhatsApp attendent et partiront dès que vous le reconnectez. Les e-mails partent normalement.',
            '',
            `Reconnecter WhatsApp : ${this.appUrl}/settings/whatsapp`,
          ].join('\n'),
        });
        sent++;
      } catch (error) {
        this.logger.warn(`Alert to an owner failed: ${String(error)}`);
      }
    }
    // Nobody was told: the next check tries again.
    if (sent === 0)
      await this.prisma.whatsappConnection.updateMany({
        where: { id: row.id },
        data: { alertedAt: null },
      });
  }

  private background(what: string, work: Promise<void>): void {
    work.catch((error: unknown) =>
      this.logger.warn(`WhatsApp ${what} failed: ${String(error)}`),
    );
  }

  private async withGateway<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof WhatsappError)) throw error;
      this.logger.warn(`WhatsApp gateway: ${error.message}`);
      throw new ServiceUnavailableException(
        'WhatsApp is not answering, try again in a moment',
      );
    }
  }

  private find(organizationId: string): Promise<WhatsappConnection | null> {
    return this.prisma.whatsappConnection.findUnique({
      where: { organizationId },
    });
  }

  private async toDto(
    organizationId: string,
    row: WhatsappConnection | null,
  ): Promise<WhatsappStatusDto> {
    const waiting = row?.linkedAt
      ? await this.prisma.notification.count({
          where: { organizationId, channel: 'WHATSAPP', status: 'QUEUED' },
        })
      : 0;
    return {
      available: this.provider.configured,
      state:
        !row || (row.state === 'LINKING' && !row.linkingSince)
          ? 'OFF'
          : row.state,
      phone: row?.phone ?? null,
      displayName: row?.displayName ?? null,
      linkedAt: row?.linkedAt?.toISOString() ?? null,
      lostAt: row?.lostAt?.toISOString() ?? null,
      waiting,
      failed: Boolean(row?.lastError) && row?.state !== 'CONNECTED',
    };
  }
}

/** After a link ended or a try to link failed. */
function notLinked(row: WhatsappConnection) {
  return {
    state: row.linkedAt ? ('LOST' as const) : ('LINKING' as const),
    linkingSince: null,
    lostAt: row.linkedAt ? (row.lostAt ?? new Date()) : null,
  };
}
