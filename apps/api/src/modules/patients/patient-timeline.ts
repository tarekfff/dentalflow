import type { TimelineEntryDto } from '@dentalflow/validation';
import type { AuthUser } from '../../common/auth/auth-user';
import type { PrismaService } from '../../infrastructure/database/prisma.service';

const LENGTH = 100;

/**
 * Everything that happened with a patient, newest first: visits, messages sent and, with
 * the CRM, calls, notes and requests.
 */
export async function patientTimeline(
  prisma: PrismaService,
  auth: AuthUser,
  patientId: string,
): Promise<TimelineEntryDto[]> {
  const { organizationId } = auth;
  const crm = auth.plan.features.includes('CRM');
  const [visits, messages, interactions, leads] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        organizationId,
        patientId,
        status: { in: ['COMPLETED', 'CANCELLED', 'NO_SHOW'] },
      },
      include: {
        service: { select: { name: true, icon: true } },
        dentist: { select: { displayName: true } },
      },
      orderBy: { startsAt: 'desc' },
      take: LENGTH,
    }),
    prisma.notification.findMany({
      where: { organizationId, status: 'SENT', appointment: { patientId } },
      orderBy: { createdAt: 'desc' },
      take: LENGTH,
    }),
    crm
      ? prisma.interaction.findMany({
          where: {
            organizationId,
            OR: [{ patientId }, { lead: { patientId } }],
          },
          include: { createdBy: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: LENGTH,
        })
      : [],
    crm
      ? prisma.lead.findMany({
          where: { organizationId, patientId },
          include: { service: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: LENGTH,
        })
      : [],
  ]);

  const entries: TimelineEntryDto[] = [
    ...visits.map((v) => ({
      id: v.id,
      at: v.startsAt.toISOString(),
      type: 'visit' as const,
      status: v.status as 'COMPLETED' | 'CANCELLED' | 'NO_SHOW',
      service: v.service,
      dentist: v.dentist.displayName,
      reason: v.cancellationReason,
    })),
    ...messages.map((m) => ({
      id: m.id,
      at: (m.sentAt ?? m.createdAt).toISOString(),
      type: 'message' as const,
      kind: m.kind,
      channel: m.channel,
    })),
    ...interactions.map((i) => ({
      id: i.id,
      at: i.createdAt.toISOString(),
      type: 'interaction' as const,
      kind: i.kind,
      note: i.note,
      by: i.createdBy?.name ?? null,
    })),
    ...leads.map((l) => ({
      id: l.id,
      at: l.createdAt.toISOString(),
      type: 'request' as const,
      source: l.source,
      service: l.service?.name ?? null,
    })),
  ];
  return entries.sort((a, b) => b.at.localeCompare(a.at)).slice(0, LENGTH);
}
