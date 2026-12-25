import { boxesToOrder } from './stock.service';

describe('boxesToOrder', () => {
  const item = { minQuantity: 100, packSize: 50 };

  it('orders nothing above the alert level', () => {
    expect(boxesToOrder(item, 101, 10)).toBe(0);
  });
  it('fills up to twice the alert level when little is used', () => {
    expect(boxesToOrder(item, 100, 0)).toBe(2);
    expect(boxesToOrder(item, 40, 1)).toBe(4);
  });
  it('covers a month above the alert level when more is used', () => {
    expect(boxesToOrder(item, 100, 10)).toBe(6);
  });
  it('orders at least one box, even without an alert level', () => {
    expect(boxesToOrder({ minQuantity: 0, packSize: 1 }, 0, 0)).toBe(1);
  });
});
