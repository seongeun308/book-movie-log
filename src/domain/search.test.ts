import { describe, expect, it } from 'vitest';

import { groupSearchItems, representative, type SearchItem } from './search';

function book(isbn: string, groupKey: string, editionLabel: string | null = null): SearchItem {
  return {
    key: `book:${isbn}`,
    type: 'book',
    source: 'kakao',
    sourceId: isbn,
    title: '데미안',
    editionLabel,
    originalTitle: null,
    creators: ['헤르만 헤세'],
    translators: [],
    publisher: null,
    date: null,
    coverUrl: null,
    isbn13: isbn,
    groupKey,
    recorded: null,
    otherEdition: null,
  };
}

const movie = (id: string): SearchItem => ({
  ...book('x', 'x'),
  key: `movie:tmdb:${id}`,
  type: 'movie',
  source: 'tmdb',
  sourceId: id,
  isbn13: null,
  groupKey: null,
});

describe('검색 결과 묶기', () => {
  it('같은 groupKey 의 책은 한 묶음, 처음 나온 순서 유지', () => {
    const items = [book('1', 'a', '리커버'), movie('9'), book('2', 'b'), book('3', 'a')];
    const groups = groupSearchItems(items);
    expect(groups.map((g) => g.items.map((i) => i.sourceId))).toEqual([['1', '3'], ['9'], ['2']]);
  });

  it('대표 판본: 판본 표시 없는 기본판 우선', () => {
    const [g] = groupSearchItems([book('1', 'a', '리커버'), book('3', 'a')]);
    expect(representative(g).sourceId).toBe('3');
  });

  it('대표 판본: 이미 기록한 판본이 가장 먼저', () => {
    const recorded = {
      ...book('1', 'a', '양장'),
      recorded: { workId: 'w', status: 'done' as const, round: 1, editionId: 'e1' },
    };
    const [g] = groupSearchItems([book('3', 'a'), recorded]);
    expect(representative(g).sourceId).toBe('1');
  });
});
