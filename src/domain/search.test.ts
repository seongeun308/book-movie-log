import { describe, expect, it } from 'vitest';

import { normalizeTitle } from './edition';
import {
  bookPersonMatch,
  extentLabel,
  extentRequests,
  groupSearchItems,
  isMovieSourceId,
  isSelfAppearance,
  matchedPersonLabel,
  MAX_EXTENT_ITEMS,
  mergeSearchResults,
  nameMatch,
  orderPersonCredits,
  personTypeFirst,
  pickPeople,
  representative,
  searchedPeople,
  type PersonCandidate,
  type SearchItem,
  wantsPersonSearch,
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

describe('인물로 찾기', () => {
  const person = (
    id: number,
    name: string,
    popularity: number,
    department = 'Directing',
    originalName = name,
  ): PersonCandidate => ({ id, name, originalName, popularity, department });

  it('이름 비교는 공백·대소문자 무시, 같으면 exact · 품으면 partial', () => {
    expect(nameMatch('Christopher Nolan', 'christophernolan')).toBe('exact');
    expect(nameMatch('크리스토퍼 놀란', '놀란')).toBe('partial');
    expect(nameMatch('보라', '사랑')).toBeNull();
    expect(nameMatch('', '사랑')).toBeNull();
  });

  it('한 글자 검색어는 인물 검색을 하지 않음', () => {
    expect(wantsPersonSearch('톰')).toBe(false);
    expect(wantsPersonSearch(' 봉 ')).toBe(false);
    expect(wantsPersonSearch('봉준')).toBe(true);
  });

  it('이름이 맞는 감독·배우만, 인기순 — 둘째는 첫째 인기의 절반 이상일 때만', () => {
    const picked = pickPeople(
      [
        person(1, '조나단 놀란', 2.5, 'Acting'),
        person(5, '놀란 작가', 9, 'Writing'), // 작가는 영화 목록을 가져오지 않음
        person(2, '크리스토퍼 놀란', 10.2),
        person(3, '보라', 30, 'Acting'), // 이름이 안 맞음
        person(4, '놀란 편집자', 50, 'Editing'), // 분야가 다름
      ],
      '놀란',
    );
    expect(picked.map((p) => p.id)).toEqual([2]);

    const two = pickPeople(
      [person(1, '톰 크루즈', 11, 'Acting'), person(2, '톰 하디', 10, 'Acting')],
      '톰',
    );
    expect(two.map((p) => p.id)).toEqual([1, 2]);
  });

  it('원어 이름으로도 맞춤', () => {
    const picked = pickPeople(
      [person(525, '크리스토퍼 놀란', 10, 'Directing', 'Christopher Nolan')],
      'Christopher Nolan',
    );
    expect(picked.map((p) => p.id)).toEqual([525]);
  });

  it('본인 출연·이름 없는 역은 출연으로 치지 않음', () => {
    expect(isSelfAppearance('Self')).toBe(true);
    expect(isSelfAppearance('Himself - Director')).toBe(true);
    expect(isSelfAppearance('Soldier (uncredited)')).toBe(true);
    expect(isSelfAppearance('')).toBe(true);
    expect(isSelfAppearance('Kim Ki-taek')).toBe(false);
  });

  it('인물의 영화: 같은 영화는 감독으로 하나, 주 분야 먼저, 인기순, 상한', () => {
    const credits = [
      { id: 1, role: 'cast' as const, popularity: 50 },
      { id: 2, role: 'director' as const, popularity: 10 },
      { id: 3, role: 'director' as const, popularity: 30 },
      { id: 2, role: 'cast' as const, popularity: 10 },
    ];
    expect(orderPersonCredits(credits, 'Directing').map((c) => [c.id, c.role])).toEqual([
      [3, 'director'],
      [2, 'director'],
      [1, 'cast'],
    ]);
    expect(orderPersonCredits(credits, 'Acting').map((c) => c.id)).toEqual([1, 3, 2]);
    expect(orderPersonCredits(credits, 'Directing', 2)).toHaveLength(2);
  });

  it('책: 검색어와 맞는 저자, 없으면 역자 — 정확히 같은 이름 우선', () => {
    expect(bookPersonMatch(['한강'], [], '한강')).toEqual({ role: 'author', name: '한강' });
    expect(bookPersonMatch(['한강원', '한강'], [], '한강')).toEqual({
      role: 'author',
      name: '한강',
    });
    expect(bookPersonMatch(['헤르만 헤세'], ['전영애'], '전영애')).toEqual({
      role: 'translator',
      name: '전영애',
    });
    expect(bookPersonMatch(['헤르만 헤세'], [], '데미안')).toBeNull();
  });

  it('표시 문구', () => {
    expect(matchedPersonLabel({ role: 'director', name: '봉준호' })).toBe('감독 봉준호');
    expect(matchedPersonLabel({ role: 'cast', name: '송강호' })).toBe('출연 송강호');
    expect(matchedPersonLabel({ role: 'author', name: '한강' })).toBe('저자 한강');
    expect(matchedPersonLabel(null)).toBeNull();
    expect(matchedPersonLabel(undefined)).toBeNull();
  });
});

describe('제목 · 인물 결과 합치기', () => {
  const m = (id: string, title: string, matchedPerson: SearchItem['matchedPerson'] = null) => ({
    ...movie(id),
    title,
    matchedPerson,
  });
  const merge = (q: string, t: SearchItem[], p: SearchItem[]) =>
    mergeSearchResults(q, t, p, normalizeTitle).map((i) => i.sourceId);

  it('제목 일치 → 인물 이름 일치 → 나머지 제목 결과 → 이름 일부만 맞는 인물', () => {
    const titles = [m('1', '봉준호 감독의 세계'), m('2', '봉준호')];
    const people = [
      m('3', '기생충', { role: 'director', name: '봉준호' }),
      m('4', '럭키 몬스터', { role: 'director', name: '봉준영' }),
    ];
    expect(merge('봉준호', titles, people)).toEqual(['2', '3', '1', '4']);
    expect(merge('봉준', titles, [people[1]])).toEqual(['1', '2', '4']);
  });

  it('같은 작품은 하나로 — 앞선 자리를 지키고 인물 표시는 남김', () => {
    const titles = [m('1', '기생충')];
    const people = [
      m('1', '기생충', { role: 'cast', name: '송강호' }),
      m('2', '살인의 추억', { role: 'cast', name: '송강호' }),
    ];
    const out = mergeSearchResults('기생충', titles, people, normalizeTitle);
    expect(out.map((i) => i.sourceId)).toEqual(['1', '2']);
    expect(out[0].matchedPerson).toEqual({ role: 'cast', name: '송강호' });
  });

  it('제목 목록에서 왔어도 인물 이름이 정확히 맞으면 인물 단계로 올라감', () => {
    const titles = [m('1', '아무 책'), m('2', '흰', { role: 'author', name: '한강' })];
    expect(merge('한강', titles, [])).toEqual(['2', '1']);
  });
});

describe('인물 결과의 영화·책 순서', () => {
  const item = (id: string, type: SearchItem['type'], name: string): SearchItem => ({
    ...movie(id),
    key: `${type}:${id}`,
    type,
    title: `작품 ${id}`,
    matchedPerson: { role: type === 'movie' ? 'director' : 'author', name },
  });

  it('이름난 영화인이면 영화 먼저, 아니면 책 먼저', () => {
    expect(personTypeFirst(3.4)).toBe('movie');
    expect(personTypeFirst(0.4)).toBe('book');
    expect(personTypeFirst(null)).toBe('book');
  });

  it('제목 목록에서 온 동명이인 저자 책도 typeFirst 에 따라 영화 뒤로', () => {
    const titles = [item('b1', 'book', '봉준호')];
    const people = [item('m1', 'movie', '봉준호'), item('m2', 'movie', '봉준호')];
    const ids = (t: SearchItem['type']) =>
      mergeSearchResults('봉준호', titles, people, normalizeTitle, t).map((i) => i.sourceId);
    expect(ids('movie')).toEqual(['m1', 'm2', 'b1']);
    expect(ids('book')).toEqual(['b1', 'm1', 'm2']);
  });
});

it('원어 이름으로 찾은 인물도 이름 일치 단계', () => {
  const nolan = {
    ...movie('1'),
    title: '인셉션',
    matchedPerson: {
      role: 'director' as const,
      name: '크리스토퍼 놀란',
      originalName: 'Christopher Nolan',
    },
  };
  const other = { ...movie('2'), title: 'Christopher Nolan Experience' };
  expect(
    mergeSearchResults('Christopher Nolan', [other], [nolan], normalizeTitle).map(
      (i) => i.sourceId,
    ),
  ).toEqual(['1', '2']);
});

describe('searchedPeople', () => {
  const item = (key: string, matchedPerson: SearchItem['matchedPerson']) =>
    ({ key, matchedPerson }) as SearchItem;
  it('TMDB id 가 있는 감독·배우만, 순서대로 한 번씩', () => {
    expect(
      searchedPeople([
        item('a', { role: 'author', name: '봉준호' }),
        item('b', { role: 'director', name: '봉준호', tmdbId: 21684 }),
        item('c', { role: 'cast', name: '봉준호', tmdbId: 21684 }),
        item('d', { role: 'cast', name: '송강호' }),
        item('e', null),
        item('f', { role: 'cast', name: '봉준호2', tmdbId: 5 }),
        item('g', { role: 'cast', name: '봉준호3', tmdbId: 6 }),
      ]),
    ).toEqual([
      { tmdbId: 21684, name: '봉준호', role: 'director' },
      { tmdbId: 5, name: '봉준호2', role: 'cast' },
    ]);
  });

  it('책 저자는 검색어와 이름이 정확히 같을 때만 (이름 기반), 옮긴이는 빼고', () => {
    const items = [
      item('a', { role: 'translator', name: '한강' }),
      item('b', { role: 'author', name: '한강희' }),
      item('c', { role: 'author', name: '한 강' }),
      item('d', { role: 'author', name: '한강' }),
    ];
    expect(searchedPeople(items)).toEqual([]);
    expect(searchedPeople(items, 2, '한강')).toEqual([
      { tmdbId: null, name: '한 강', role: 'author', kac: null },
    ]);
  });
});
