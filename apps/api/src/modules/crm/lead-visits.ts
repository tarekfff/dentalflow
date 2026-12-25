import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import { OPEN_LEAD_STAGES } from '@dentalflow/validation';

/*
 * A request moves with its visit, whoever books it and wherever: from the board,
 * the calendar or the online booking page.
 */

type Tx = Prisma.TransactionClient;

const moved = (stage: 'BOOKED' | 'WON' | 'CONTACTED') => ({
  stage,
  stageChangedAt: new Date(),
});

/** Links the new visit to the request it answers. `leadId` is set when booked from the board. */
export async function bookRequest(
  tx: Tx,
  visit: {
    id: string;
    organizationId: string;
    patientId: string;
    serviceId: string;
  },
  leadId?: string,
): Promise<void> {
  const { organizationId, patientId } = visit;
  const id = leadId ?? (await findRequest(tx, visit));
  if (!id) return;
  const { count } = await tx.lead.updateMany({
    where: {
      id,
      organizationId,
      stage: { in: leadId ? [...OPEN_LEAD_STAGES, 'LOST'] : OPEN_LEAD_STAGES },
    },
    data: {
      ...moved('BOOKED'),
      appointmentId: visit.id,
      patientId,
      nextActionOn: null,
      lostReason: null,
    },
  });
  if (leadId && count === 0) {
    throw new ConflictException('This request was already booked or closed');
  }
}

/**
 * The open request this visit answers. A new person's first visit answers their request
 * whatever the treatment (often a consultation first). A patient's own visits go on
 * beside it, so theirs has to be for the same treatment.
 */
async function findRequest(
  tx: Tx,
  { organizationId, patientId, serviceId }: Parameters<typeof bookRequest>[1],
): Promise<string | undefined> {
  const patient = await tx.patient.findUniqueOrThrow({
    where: { id: patientId },
    select: { firstName: true, lastName: true, phone: true },
  });
  const same = (value: string) => ({
    equals: value,
    mode: 'insensitive' as const,
  });
  const lead = await tx.lead.findFirst({
    where: {
      organizationId,
      stage: { in: OPEN_LEAD_STAGES },
      OR: [
        { patientId, OR: [{ serviceId: null }, { serviceId }] },
        {
          patientId: null,
          // Families share a phone: one of the names has to match too.
          phone: patient.phone,
          OR: [
            { firstName: same(patient.firstName) },
            { lastName: same(patient.lastName) },
          ],
        },
      ],
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  return lead?.id;
}

/** The person came. */
export async function winRequest(tx: Tx, appointmentId: string): Promise<void> {
  await tx.lead.updateMany({
    where: { appointmentId, stage: 'BOOKED' },
    data: moved('WON'),
  });
}

/** Cancelled or missed: someone has to call again. */
export async function reopenRequest(
  tx: Tx,
  appointmentId: string,
): Promise<void> {
  await tx.lead.updateMany({
    where: { appointmentId, stage: 'BOOKED' },
    data: { ...moved('CONTACTED'), appointmentId: null },
  });
}
