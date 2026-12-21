import { randomBytes } from 'node:crypto';

/** "Cabinet Dr. Benali" -> "cabinet-dr-benali". Falls back to "clinic". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || 'clinic';
}

export function randomSlugSuffix(): string {
  return randomBytes(3).toString('hex');
}
