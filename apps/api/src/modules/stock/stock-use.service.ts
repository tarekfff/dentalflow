import { Injectable } from '@nestjs/common';
import type { Prisma } from '@dentalflow/database';
import { zonedDate } from '@dentalflow/validation';
import { includes, withPlan } from '../../common/plan/clinic-plan';
import { lockItems, takeUnits } from './stock-ledger';

/** Takes what a visit used out of the stock. Called when the visit is completed. */
@Injectable()
export class StockUseService {
  /**
   * Never stops the visit: when the shelf holds less than the treatment needs (someone
   * forgot to enter a delivery), it takes what is there.
   */
  async useForVisit(
    tx: Prisma.TransactionClient,
    visit: { id: string; organizationId: string; serviceId: string },
    userId: string | null,
  ): Promise<void> {
    const supplies = await tx.treatmentSupply.findMany({
      where: {
        organizationId: visit.organizationId,
        serviceId: visit.serviceId,
        item: { archivedAt: null },
      },
    });
    if (supplies.length === 0) return;
    const org = await tx.organization.findUniqueOrThrow({
      where: { id: visit.organizationId },
      ...withPlan,
    });
    if (!includes(org, 'STOCK')) return;

    const today = zonedDate(new Date(), org.timezone);
    const items = await lockItems(
      tx,
      visit.organizationId,
      supplies.map((s) => s.itemId),
    );
    for (const { itemId, quantity } of supplies) {
      await takeUnits(
        tx,
        items.get(itemId)!,
        quantity,
        'USED',
        { today },
        { userId, appointmentId: visit.id },
      );
    }
  }
}
