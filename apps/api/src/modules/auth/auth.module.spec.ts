import { resolveJwtSecret } from './auth.module';

describe('resolveJwtSecret', () => {
  const strong = 'x'.repeat(32);

  it('uses the configured secret when it is long enough', () => {
    expect(resolveJwtSecret(strong, 'production')).toBe(strong);
    expect(resolveJwtSecret(strong, 'development')).toBe(strong);
  });

  it('refuses to start in production without a strong secret', () => {
    expect(() => resolveJwtSecret(undefined, 'production')).toThrow(
      /JWT_SECRET/,
    );
    expect(() => resolveJwtSecret('', 'production')).toThrow(/JWT_SECRET/);
    expect(() => resolveJwtSecret('short', 'production')).toThrow(/JWT_SECRET/);
  });

  it('never falls back to a fixed secret outside production', () => {
    const a = resolveJwtSecret(undefined, 'development');
    const b = resolveJwtSecret(undefined, undefined);
    expect(a).toHaveLength(64);
    expect(a).not.toBe(b);
    expect(resolveJwtSecret('short', 'development')).not.toBe('short');
  });
});
