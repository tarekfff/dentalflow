import { slugify } from './slug';

describe('slugify', () => {
  it.each([
    ['Cabinet Dentaire El Djazair', 'cabinet-dentaire-el-djazair'],
    ['Clinique Dr. Benali  & Fils', 'clinique-dr-benali-fils'],
    ['Élégance Dentaire', 'elegance-dentaire'],
    ['عيادة الأسنان', 'clinic'],
    ['  --  ', 'clinic'],
  ])('%s -> %s', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it('caps the length at 40 characters', () => {
    expect(slugify('a'.repeat(60)).length).toBe(40);
  });
});
