import { Injectable } from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import { PrismaService } from '../../infrastructure/database/prisma.service';

export type AuditActorType = 'USER' | 'PATIENT' | 'SYSTEM';

export interface AuditEntry {
  organizationId: string;
  actorType: AuditActorType;
  actorUserId?: string | null;
  entityType: 'Appointment' | 'Subscription';
  entityId: string;
  action:
    | 'created'
    | 'moved'
    | 'cancelled'
    | 'status_changed'
    | 'plan_changed'
    | 'plan_requested';
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
}

/** Appends to AuditLog. Pass the transaction so the log commits with the change. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    entry: AuditEntry,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await tx.auditLog.create({
      data: { ...entry, actorUserId: entry.actorUserId ?? null },
    });
  }
}
