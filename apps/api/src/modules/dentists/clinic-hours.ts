import type { Prisma } from '@dentalflow/database';

/** Gives these dentists of the clinic a fresh copy of its hours. */
export async function copyClinicHours(
  tx: Prisma.TransactionClient,
  organizationId: string,
  dentistIds: string[],
): Promise<void> {
  if (dentistIds.length === 0) return;
  const hours = await tx.clinicHours.findMany({
    where: { organizationId },
    select: { weekday: true, startMinute: true, endMinute: true },
  });
  await tx.availability.deleteMany({
    where: { organizationId, dentistId: { in: dentistIds } },
  });
  await tx.availability.createMany({
    data: dentistIds.flatMap((dentistId) =>
      hours.map((slot) => ({ ...slot, dentistId, organizationId })),
    ),
  });
}
