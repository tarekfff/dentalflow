import type {
  FinanceReportDto,
  StockItemDetailDto,
  StockItemDto,
  StockOrderDto,
  StockSummaryDto,
  SupplierDto,
  TreatmentSuppliesDto,
} from '@dentalflow/validation';
import { caller, setUpClinic, TestClinic } from './utils/clinic';
import { createTestApp, resetDatabase, TestApp } from './utils/test-app';

const DAY_MS = 86_400_000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

describe('Stock (e2e)', () => {
  let t: TestApp;
  let a: TestClinic;
  const call = caller(() => t);

  const gloves = {
    name: 'Gants nitrile M',
    category: 'PROTECTION',
    unit: 'paire',
    packSize: 50,
    packPrice: 1000,
    minQuantity: 20,
  };
  const createItem = async (body: object = {}, session = a.owner) =>
    (
      await call(session, 'post', '/stock/items', {
        ...gloves,
        ...body,
      }).expect(201)
    ).body as StockItemDto;
  const getItem = async (id: string, session = a.owner) =>
    (await call(session, 'get', `/stock/items/${id}`).expect(200))
      .body as StockItemDetailDto;
  const move = (id: string, body: object) =>
    call(a.receptionist, 'post', `/stock/items/${id}/movements`, body);
  /** A visit ready to be completed. */
  const arrive = async (hour = 10) => {
    const { body: patient } = await call(a.receptionist, 'post', '/patients', {
      firstName: 'Sarah',
      lastName: 'Mansouri',
      phone: '0661987654',
    }).expect(201);
    const { body: visit } = await call(
      a.receptionist,
      'post',
      '/appointments',
      {
        patientId: patient.id,
        dentistId: a.dentistId,
        serviceId: a.serviceId,
        startsAt: new Date(Date.UTC(2030, 0, 8, hour)).toISOString(),
      },
    ).expect(201);
    await call(a.receptionist, 'patch', `/appointments/${visit.id}/status`, {
      status: 'ARRIVED',
    }).expect(200);
    return () =>
      call(a.receptionist, 'patch', `/appointments/${visit.id}/status`, {
        status: 'COMPLETED',
      });
  };
  const uses = (items: { itemId: string; quantity: number }[]) =>
    call(a.owner, 'put', `/stock/treatments/${a.serviceId}`, { items });

  beforeAll(async () => {
    t = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    a = await setUpClinic(t, 'a.dz');
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('follows a product from the shelf to the alert, with its price for the owner only', async () => {
    const item = await createItem({ quantity: 30 });
    expect(item).toMatchObject({
      quantity: 30,
      level: 'OK',
      toOrder: 0,
      packPrice: 1000,
    });

    const { body } = await move(item.id, { kind: 'USED', quantity: 12 }).expect(
      201,
    );
    expect(body).toMatchObject({
      quantity: 18,
      level: 'LOW',
      toOrder: 2,
      packPrice: null,
    });
    const refused = await move(item.id, { kind: 'USED', quantity: 19 }).expect(
      409,
    );
    expect(refused.body).toMatchObject({ code: 'NOT_ENOUGH', available: 18 });
    await move(item.id, { kind: 'LOST', quantity: 18 }).expect(201);

    const detail = await getItem(item.id);
    expect(detail).toMatchObject({ quantity: 0, level: 'OUT', lots: [] });
    expect(detail.movements.map((m) => [m.kind, m.quantity, m.by])).toEqual([
      ['LOST', -18, 'Sofia'],
      ['USED', -12, 'Sofia'],
      ['COUNTED', 30, 'Owner of Clinic a.dz'],
    ]);

    // A receptionist can't set a price, and does not erase one either.
    await call(a.receptionist, 'patch', `/stock/items/${item.id}`, {
      name: 'Gants M',
      packPrice: 1,
    }).expect(200);
    expect(await getItem(item.id)).toMatchObject({
      name: 'Gants M',
      packPrice: 1000,
    });
  });

  it('uses first what expires first, and never what has expired', async () => {
    const item = await createItem({ minQuantity: 0 });
    const receive = (quantity: number, expiresOn: string) =>
      move(item.id, { kind: 'RECEIVED', quantity, expiresOn }).expect(201);
    await receive(10, inDays(200));
    await receive(5, inDays(20));
    await receive(4, inDays(-3));

    let detail = await getItem(item.id);
    expect(detail).toMatchObject({
      quantity: 15,
      expired: 4,
      expiresSoonOn: inDays(20),
    });
    expect(detail.lots.map((l) => l.state)).toEqual(['EXPIRED', 'SOON', 'OK']);

    await move(item.id, { kind: 'USED', quantity: 7 }).expect(201);
    detail = await getItem(item.id);
    expect(detail.lots.map((l) => l.quantity)).toEqual([4, 8]);

    // Throwing the expired lot away.
    await move(item.id, {
      kind: 'LOST',
      quantity: 4,
      lotId: detail.lots[0].id,
    }).expect(201);
    expect(await getItem(item.id)).toMatchObject({ quantity: 8, expired: 0 });
  });

  it('never goes below zero when two people take the last units at once', async () => {
    const item = await createItem({ quantity: 10 });
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => move(item.id, { kind: 'USED', quantity: 5 })),
    );
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
      201, 201, 409, 409,
    ]);
    expect((await getItem(item.id)).quantity).toBe(0);
  });

  it('takes out what a visit used, once, when it is completed', async () => {
    const item = await createItem({ quantity: 30 });
    const masks = await createItem({ name: 'Masques', quantity: 1 });
    await uses([
      { itemId: item.id, quantity: 2 },
      { itemId: masks.id, quantity: 3 },
    ]).expect(204);
    const { body } = await call(a.owner, 'get', '/stock/treatments').expect(
      200,
    );
    expect((body as TreatmentSuppliesDto[])[0]).toMatchObject({
      name: 'Détartrage',
      items: [{ quantity: 2 }, { quantity: 3 }],
      cost: 100,
    });

    const complete = await arrive();
    const results = await Promise.all([complete(), complete()]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
      200, 409,
    ]);

    const detail = await getItem(item.id);
    expect(detail.quantity).toBe(28);
    expect(detail.movements[0]).toMatchObject({
      kind: 'USED',
      quantity: -2,
      visit: { patient: 'Sarah Mansouri', service: 'Détartrage' },
    });
    // The visit is never stopped by a shelf that is short.
    expect((await getItem(masks.id)).quantity).toBe(0);
  });

  it('leaves the stock alone when the plan no longer includes it', async () => {
    const item = await createItem({ quantity: 30 });
    await uses([{ itemId: item.id, quantity: 2 }]).expect(204);
    await t.prisma.organization.update({
      where: { id: a.organizationId },
      data: { planId: 'cabinet' },
    });
    const { body } = await call(a.owner, 'get', '/stock/items').expect(402);
    expect(body).toMatchObject({ code: 'PLAN_FEATURE', feature: 'STOCK' });
    await (await arrive())().expect(200);
    expect(
      await t.prisma.stockMovement.count({ where: { kind: 'USED' } }),
    ).toBe(0);
  });

  it('corrects the shelf after a count, up and down', async () => {
    const [up, down, same] = [
      await createItem({ name: 'A', quantity: 10 }),
      await createItem({ name: 'B', quantity: 10 }),
      await createItem({ name: 'C', quantity: 10 }),
    ];
    const count = (items: object[]) =>
      call(a.receptionist, 'post', '/stock/count', { items });
    await count([
      { itemId: up.id, quantity: 12 },
      { itemId: down.id, quantity: 7 },
      { itemId: same.id, quantity: 10 },
    ]).expect(204);
    expect((await getItem(up.id)).quantity).toBe(12);
    expect((await getItem(down.id)).movements[0]).toMatchObject({
      kind: 'COUNTED',
      quantity: -3,
    });
    expect((await getItem(same.id)).movements).toHaveLength(1);
    await count([
      { itemId: up.id, quantity: 1 },
      { itemId: up.id, quantity: 2 },
    ]).expect(400);
  });

  it('orders from a supplier and receives what came, once', async () => {
    const supplier = (
      await call(a.owner, 'post', '/stock/suppliers', {
        name: 'Dentaire du Centre',
        phone: '0550000011',
      }).expect(201)
    ).body as SupplierDto;
    const item = await createItem({ quantity: 5, supplierId: supplier.id });
    const other = await createItem({ name: 'Masques' });
    expect(item).toMatchObject({ level: 'LOW', toOrder: 1 });

    const order = (
      await call(a.receptionist, 'post', '/stock/orders', {
        supplierId: supplier.id,
        lines: [
          { itemId: item.id, packs: 3 },
          { itemId: other.id, packs: 1 },
        ],
      }).expect(201)
    ).body as StockOrderDto;
    expect(order).toMatchObject({
      status: 'ORDERED',
      supplier: { phone: '+213550000011' },
    });
    // On its way: nothing to order again, nothing on the shelf yet.
    expect(await getItem(item.id)).toMatchObject({
      quantity: 5,
      onOrder: 150,
      toOrder: 0,
    });

    const [line] = order.lines.filter((l) => l.itemId === item.id);
    const receive = () =>
      call(a.receptionist, 'post', `/stock/orders/${order.id}/receive`, {
        lines: [
          {
            lineId: line.id,
            packs: 2,
            expiresOn: inDays(300),
            lotNumber: 'L1',
          },
        ],
      });
    const results = await Promise.all([receive(), receive()]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([
      200, 409,
    ]);
    const detail = await getItem(item.id);
    expect(detail).toMatchObject({ quantity: 105, onOrder: 0 });
    expect(detail.lots.map((l) => l.lotNumber)).toEqual(['L1', null]);
    // What did not come has to be ordered again.
    expect(await getItem(other.id)).toMatchObject({ quantity: 0, toOrder: 1 });
    await call(
      a.receptionist,
      'post',
      `/stock/orders/${order.id}/cancel`,
    ).expect(409);
  });

  it('adds a ready-made list, and sums up for the overview', async () => {
    await call(a.owner, 'post', '/stock/items/batch', {
      items: [
        { ...gloves, quantity: 100 },
        { ...gloves, name: 'Masques', quantity: 0 },
        { ...gloves, name: 'Aiguilles', quantity: 60, expiresOn: inDays(10) },
      ],
    }).expect(201);
    const summary = async (session = a.owner) =>
      (await call(session, 'get', '/stock/summary').expect(200))
        .body as StockSummaryDto;
    expect(await summary()).toEqual({
      items: 3,
      toOrder: 1,
      out: 1,
      expiring: 1,
      value: 3200,
    });
    expect((await summary(a.receptionist)).value).toBeNull();
  });

  it('shows in the finances what was used and bought', async () => {
    const finance = async () =>
      (await call(a.owner, 'get', '/reports/finance?period=30d').expect(200))
        .body as FinanceReportDto;
    expect((await finance()).stock).toBeNull();
    const item = await createItem({ quantity: 50 });
    await move(item.id, { kind: 'RECEIVED', quantity: 50 }).expect(201);
    await move(item.id, { kind: 'USED', quantity: 10 }).expect(201);
    await move(item.id, { kind: 'LOST', quantity: 5 }).expect(201);
    expect((await finance()).stock).toEqual({ used: 300, bought: 1000 });
  });

  it('never shows or takes anything from another clinic', async () => {
    const b = await setUpClinic(t, 'b.dz');
    const item = await createItem({ quantity: 10 });
    const { body: supplier } = await call(a.owner, 'post', '/stock/suppliers', {
      name: 'S',
    }).expect(201);
    const { body: order } = await call(a.owner, 'post', '/stock/orders', {
      lines: [{ itemId: item.id, packs: 1 }],
    }).expect(201);
    const own = { itemId: item.id, quantity: 1 };
    for (const [method, path, body] of [
      ['get', `/stock/items/${item.id}`, undefined],
      ['patch', `/stock/items/${item.id}`, { name: 'x' }],
      [
        'post',
        `/stock/items/${item.id}/movements`,
        { kind: 'USED', quantity: 1 },
      ],
      ['post', '/stock/items', { ...gloves, supplierId: supplier.id }],
      ['post', '/stock/count', { items: [own] }],
      ['patch', `/stock/suppliers/${supplier.id}`, { name: 'x' }],
      ['post', '/stock/orders', { lines: [{ itemId: item.id, packs: 1 }] }],
      ['post', `/stock/orders/${order.id}/cancel`, undefined],
      [
        'post',
        `/stock/orders/${order.id}/receive`,
        { lines: [{ lineId: order.lines[0].id, packs: 1 }] },
      ],
      ['put', `/stock/treatments/${b.serviceId}`, { items: [own] }],
      ['put', `/stock/treatments/${a.serviceId}`, { items: [] }],
    ] as const) {
      const res = await call(b.owner, method, path, body);
      expect([method, path, res.status]).toEqual([method, path, 404]);
    }
    for (const path of ['items', 'suppliers', 'orders']) {
      const { body } = await call(b.owner, 'get', `/stock/${path}`).expect(200);
      expect(body).toEqual([]);
    }
    expect((await getItem(item.id)).quantity).toBe(10);
  });
});
