import { describe, expect, it } from 'vitest';

import {
  favoriteCounts,
  favoriteLabel,
  isFavorite,
  knownWork,
  listFavorites,
  pickFavoriteEdition,
  withFavorite,
  type Favorite,
} from './favorite';

const fav = (workId: string, over: Partial<Favorite> = {}): Favorite => ({
  workId,
  editionId: null,
  favoritedAt: '2026-12-01T00:00:00Z',
  type: 'movie',
  title: workId,
  creators: [],
  coverUrl: null,
  source: 'tmdb',
  sourceId: workId,
  groupKey: null,
  isbns: [],
  ...over,
});
const book = (workId: string, over: Partial<Favorite> = {}) =>
  fav(workId, { type: 'book', source: 'kakao', ...over });

const movieItem = {
  type: 'movie' as const,
  source: 'tmdb' as const,
  sourceId: '10',
  isbn13: null,
  groupKey: null,
  recorded: null,
  otherEdition: null,
};
const bookItem = {
  ...movieItem,
  type: 'book' as const,
  source: 'kakao' as const,
  sourceId: '9780000000001',
  isbn13: '9780000000001',
  groupKey: '채식주의자|한강',
};
const info = (workId: string) => ({ workId, status: 'done' as const, round: 1, editionId: 'e' });

describe('찜한 작품 목록', () => {
  const list = [
    fav('old', { favoritedAt: '2026-12-01T00:00:00Z' }),
    book('new', { favoritedAt: '2026-12-03T00:00:00+09:00' }),
    fav('mid', { favoritedAt: '2026-12-02T00:00:00Z' }),
    fav('unknown', { title: '', favoritedAt: '2026-12-09T00:00:00Z' }),
  ];

  it('최근 찜한 순 (시간대가 달라도 시각으로), 탭으로 거름', () => {
    expect(listFavorites(list, 'all').map((f) => f.workId)).toEqual(['new', 'mid', 'old']);
    expect(listFavorites(list, 'movie').map((f) => f.workId)).toEqual(['mid', 'old']);
    expect(listFavorites(list, 'book').map((f) => f.workId)).toEqual(['new']);
  });

  it('작품 정보를 받지 못한 것은 목록 · 개수에서 빼고 하트에는 씀', () => {
    expect(favoriteCounts(list)).toEqual({ all: 3, movie: 2, book: 1 });
    expect(isFavorite('unknown', list)).toBe(true);
  });

  it('표지는 고른 판본, 없으면 표지가 있는 첫 판본', () => {
    const eds = [
      { id: 'a', coverUrl: null },
      { id: 'b', coverUrl: 'b.jpg' },
      { id: 'c', coverUrl: 'c.jpg' },
    ];
    expect(pickFavoriteEdition('c', eds)?.id).toBe('c');
    expect(pickFavoriteEdition('a', eds)?.id).toBe('b');
    expect(pickFavoriteEdition(null, eds)?.id).toBe('b');
    expect(pickFavoriteEdition('a', [eds[0]])?.id).toBe('a');
    expect(pickFavoriteEdition(null, [])).toBeNull();
  });
});

describe('knownWork — 검색 결과가 가리키는 작품', () => {
  it('영화는 출처와 id 가 모두 같아야 함', () => {
    const list = [fav('w', { sourceId: '10' })];
    expect(knownWork(movieItem, list)?.workId).toBe('w');
    expect(knownWork({ ...movieItem, source: 'kobis' }, list)).toBeNull();
    expect(knownWork({ ...movieItem, sourceId: '11' }, list)).toBeNull();
  });

  it('책은 ISBN, 없으면 같은 책의 다른 판본', () => {
    const isbn = book('isbn', { isbns: ['9780000000001'] });
    const group = book('group', { groupKey: '채식주의자|한강' });
    expect(knownWork(bookItem, [group, isbn])?.workId).toBe('isbn');
    expect(knownWork(bookItem, [group])?.workId).toBe('group');
    expect(knownWork({ ...bookItem, groupKey: null }, [group, book('none')])).toBeNull();
  });

  it('기록한 작품이 먼저 — 기록만 있고 찜하지 않았으면 빈 하트', () => {
    const group = book('group', { groupKey: '채식주의자|한강' });
    const recorded = knownWork({ ...bookItem, recorded: info('rec') }, [group]);
    expect(recorded).toEqual({ workId: 'rec', editionId: 'e' });
    expect(isFavorite(recorded?.workId, [group])).toBe(false);
    expect(knownWork({ ...bookItem, otherEdition: info('other') }, [group])?.workId).toBe('other');
  });
});

describe('withFavorite — 먼저 반영', () => {
  const now = '2026-12-22T00:00:00Z';

  it('찜 → 맨 앞, 풀기 → 빠짐, 다시 찜 → 한 번만 · 다시 맨 앞', () => {
    let list = [fav('a', { favoritedAt: '2026-12-10T00:00:00Z' }), fav('b')];
    list = withFavorite(list, { workId: 'b', favorite: false }, now);
    expect(list.map((f) => f.workId)).toEqual(['a']);
    list = withFavorite(list, { workId: 'b', favorite: true, preview: fav('b') }, now);
    expect(listFavorites(list, 'all').map((f) => f.workId)).toEqual(['b', 'a']);
  });

  it('이미 찜한 작품을 다시 찜해도 순서는 그대로', () => {
    const list = [fav('a'), fav('b')];
    expect(withFavorite(list, { workId: 'b', favorite: true }, now)).toEqual(list);
  });
});

it('favoriteLabel', () => {
  expect(favoriteLabel('헤어질 결심', false)).toBe('헤어질 결심 찜하기');
  expect(favoriteLabel('헤어질 결심', true)).toBe('헤어질 결심 찜 풀기');
});
