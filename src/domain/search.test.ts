import { describe, expect, it } from 'vitest';

import {
  extentLabel,
  extentRequests,
  groupSearchItems,
  isMovieSourceId,
  MAX_EXTENT_ITEMS,
  representative,
  type SearchItem,
} from './search';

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

describe('쪽수 · 러닝타임 (W10)', () => {
  it('물을 항목은 키 중복 없이, 최대 개수까지', () => {
    const items = [book('1', 'a'), book('1', 'a'), movie('9')];
    expect(extentRequests(items)).toEqual([
      { key: 'book:1', type: 'book', source: 'kakao', sourceId: '1' },
      { key: 'movie:tmdb:9', type: 'movie', source: 'tmdb', sourceId: '9' },
    ]);
    const many = Array.from({ length: MAX_EXTENT_ITEMS + 5 }, (_, i) => movie(String(i)));
    expect(extentRequests(many)).toHaveLength(MAX_EXTENT_ITEMS);
  });

  it('책은 쪽, 영화는 분 — 값이 없으면 null', () => {
    expect(extentLabel('book', { pageCount: 328, runtime: null })).toBe('328쪽');
    expect(extentLabel('movie', { pageCount: null, runtime: 137 })).toBe('137분');
    expect(extentLabel('movie', { pageCount: 328, runtime: null })).toBeNull();
    expect(extentLabel('book', undefined)).toBeNull();
  });
});

describe('영화 출처 확인 (import-work)', () => {
  it('tmdb 는 숫자 id, kobis 는 영숫자 코드만', () => {
    expect(isMovieSourceId('tmdb', '550')).toBe(true);
    expect(isMovieSourceId('kobis', '20124079')).toBe(true);
    expect(isMovieSourceId('tmdb', '550/videos')).toBe(false);
    expect(isMovieSourceId('kobis', '2012-4079')).toBe(false);
    expect(isMovieSourceId('tmdb', '')).toBe(false);
    expect(isMovieSourceId('tmdb', 550)).toBe(false);
  });

  it('다른 출처는 거절 — 공유 캐시에 엉뚱한 출처로 저장되지 않게', () => {
    expect(isMovieSourceId('kakao', '20124079')).toBe(false);
    expect(isMovieSourceId('manual', '20124079')).toBe(false);
    expect(isMovieSourceId(undefined, '550')).toBe(false);
  });
});
