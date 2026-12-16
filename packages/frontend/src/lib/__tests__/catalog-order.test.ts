import { expect, it } from 'vitest';
import { withAnchors } from '@/components/menu/addons/_components/catalog-order';

it('keeps a collection in its place when the catalog below it goes', () => {
  const catalogs = ['a', 'b', 'c'].map((id) => ({ id, type: 'movie' }));
  const at = (before?: string) => [
    { id: 'x', title: 'X', viewMode: 'ROWS' as const, folders: [], before },
  ];
  const left = (keep: string[], before?: string) =>
    withAnchors(
      at(before),
      catalogs,
      catalogs.filter((c) => keep.includes(c.id))
    )?.[0].before;
  expect(left(['a', 'c'], 'b-movie')).toBe('c-movie');
  expect(left(['a', 'b'], 'b-movie')).toBe('b-movie');
  expect(left(['a'], 'b-movie')).toBeUndefined();
  expect(left(['a'])).toBeUndefined();
});
