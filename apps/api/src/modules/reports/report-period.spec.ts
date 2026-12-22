import { bucketIndex, reportRange } from './report-period';

describe('reportRange', () => {
  it('ends today and is followed back by an equal period', () => {
    const r = reportRange('7d', '2026-03-03');
    expect(r.current).toEqual({ from: '2026-02-25', to: '2026-03-04' });
    expect(r.previous).toEqual({ from: '2026-02-18', to: '2026-02-25' });
    expect(r.buckets).toHaveLength(7);
    expect(r.buckets[6]).toBe('2026-03-03');
  });

  it('cuts 90 days into 15 equal bars', () => {
    const r = reportRange('90d', '2026-12-22');
    expect(r.buckets).toHaveLength(15);
    expect(r.previousBuckets).toHaveLength(15);
  });

  it('cuts 12 months at the first of each month, across years', () => {
    const r = reportRange('12m', '2026-02-10');
    expect(r.buckets[0]).toBe('2025-03-01');
    expect(r.buckets[11]).toBe('2026-02-01');
    expect(r.previous).toEqual({ from: '2024-03-01', to: '2025-02-11' });
  });

  it('finds the bar of a date', () => {
    const { buckets } = reportRange('12m', '2026-02-10');
    expect(bucketIndex(buckets, '2025-03-01')).toBe(0);
    expect(bucketIndex(buckets, '2026-02-10')).toBe(11);
    expect(bucketIndex(buckets, '2025-02-28')).toBe(-1);
  });
});
