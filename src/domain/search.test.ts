import { describe, expect, it } from 'vitest';

import { normalizeTitle } from './edition';
import {
  SEARCH_WARM_UP_GAP_MS,
  shouldWarmUpSearch,
  bookPersonMatch,
  famousPersonType,
  extentBatches,
  extentLabel,
  extentRequests,
  groupSearchItems,
  isMovieSourceId,
  isScopeFailure,
  isSelfAppearance,
  matchedPersonLabel,
  MAX_EXTENT_ITEMS,
  mergeSearchResults,
  nameMatch,
  orderPersonCredits,
  personTypeFirst,
  pickPeople,
  readySearchQuery,
  representative,
  scopeSearchResponse,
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

describe('검색어 준비 (조합 중 · 너무 짧음)', () => {
  it('앞뒤 공백을 떼고, 비면 빈 검색어', () => {
    expect(readySearchQuery('  기생충 ')).toBe('기생충');
    expect(readySearchQuery('   ')).toBe('');
  });

  it('마지막 글자가 자모(조합 중)면 기다림', () => {
    expect(readySearchQuery('ㅂ')).toBeNull();
    expect(readySearchQuery('봉준ㅎ')).toBeNull();
    expect(readySearchQuery('봉주ㄴ')).toBeNull();
    // 완성된 음절로 끝나면 바로
    expect(readySearchQuery('봉준호')).toBe('봉준호');
    // 중간의 자모는 상관없음
    expect(readySearchQuery('ㅋㅋ 영화')).toBe('ㅋㅋ 영화');
  });

  it('한 글자는 완성형 한글 · 한자만 (『흰』, 『시』)', () => {
    expect(readySearchQuery('흰')).toBe('흰');
    expect(readySearchQuery('家')).toBe('家');
    expect(readySearchQuery('a')).toBe('');
    expect(readySearchQuery('7')).toBe('');
    expect(readySearchQuery('?')).toBe('');
    expect(readySearchQuery('it')).toBe('it');
  });
});

describe('범위 거르기 (서버는 늘 전체)', () => {
  const res = {
    items: [movie('1'), book('2', 'a'), movie('3'), book('4', 'b')],
    failedSources: ['kobis' as const],
  };

  it('전체는 그대로, 영화·책은 순서를 지키며 거름', () => {
    expect(scopeSearchResponse(res, 'all')).toBe(res);
    expect(scopeSearchResponse(res, 'movie').items.map((i) => i.key)).toEqual([
      'movie:tmdb:1',
      'movie:tmdb:3',
    ]);
    expect(scopeSearchResponse(res, 'book').items.map((i) => i.key)).toEqual(['book:2', 'book:4']);
  });

  it('실패 출처도 그 범위 것만', () => {
    expect(scopeSearchResponse(res, 'movie').failedSources).toEqual(['kobis']);
    expect(scopeSearchResponse(res, 'book').failedSources).toEqual([]);
  });

  it('범위 결과가 비고 그 범위 출처가 실패했으면 실패로', () => {
    const kakaoDown = { items: [movie('1')], failedSources: ['kakao' as const] };
    expect(isScopeFailure(scopeSearchResponse(kakaoDown, 'book'))).toBe(true);
    expect(isScopeFailure(scopeSearchResponse(kakaoDown, 'movie'))).toBe(false);
    expect(isScopeFailure({ items: [], failedSources: [] })).toBe(false);
    expect(isScopeFailure(undefined)).toBe(false);
  });
});

describe('쪽수 · 러닝타임 (W10)', () => {
  it('보이는 묶음까지만, 묶음 단위로 잘라 물음', () => {
    const groups = groupSearchItems(Array.from({ length: 20 }, (_, i) => movie(String(i))));
    expect(extentBatches(groups, 0)).toEqual([]);
    const first = extentBatches(groups, 3, 8);
    expect(first).toHaveLength(1);
    expect(first[0].map((r) => r.sourceId)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7']);
    // 더 보이면 앞 묶음은 그대로, 뒤에 붙음
    const more = extentBatches(groups, 9, 8);
    expect(more[0]).toEqual(first[0]);
    expect(more[1].map((r) => r.sourceId)).toEqual(['8', '9', '10', '11', '12', '13', '14', '15']);
    expect(extentBatches(groups, 100, 8).flat()).toHaveLength(20);
  });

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

describe('이름난 인물 이름 = 검색어 (대표작 끌어올리기)', () => {
  const bk = (
    id: string,
    title: string,
    author: string,
    query: string,
    group = `${title}|${author}`,
  ): SearchItem => ({
    ...book(id, group),
    title,
    creators: [author],
    matchedPerson: bookPersonMatch([author], [], query),
  });
  const mv = (
    id: string,
    title: string,
    person: SearchItem['matchedPerson'] = null,
  ): SearchItem => ({
    ...movie(id),
    title,
    matchedPerson: person,
  });
  const ids = (items: SearchItem[]) => items.map((i) => i.sourceId);

  // "한강" — 제목이 "한강" 인 그림책 여러 권 + 작가 한강 (저자 검색 20권)
  const hanTitles = [
    mv('m-han', '한강'),
    bk('t1', '한강', '김하늘', '한강'),
    bk('t2', '한강', '윤태호', '한강'),
    bk('t3', '한강', '한정아', '한강'),
    bk('t4', '한강', '이루미', '한강'),
    bk('s1', '한강 스페셜 에디션', '한강', '한강'),
    bk('x1', '한강에서 보낸 하루', '박아무개', '한강'),
  ];
  const hanPeople = [
    bk('p1', '여수의 사랑', '한강', '한강'),
    bk('p2', '빛과 실', '한강', '한강'),
    bk('p2b', '빛과 실', '한강', '한강'), // 같은 책 다른 판본
    bk('p3', '서랍에 저녁을 넣어 두었다', '한강', '한강'),
    bk('p4', '작별하지 않는다', '한강', '한강'),
    bk('p5', '소년이 온다', '한강', '한강'),
    bk('p6', '채식주의자', '한강', '한강'),
  ];

  it('"한강" — 종류별 첫 제목 일치 → 작가 한강 대표작 4권 → 나머지 제목 일치 → 나머지', () => {
    const out = ids(mergeSearchResults('한강', hanTitles, hanPeople, normalizeTitle, 'book', null));
    expect(out.slice(0, 6)).toEqual(['m-han', 't1', 'p1', 'p2', 'p3', 'p4']);
    // 다른 판본(p2b)은 대표작으로 두 번 끌어올리지 않음
    expect(out.indexOf('p2b')).toBeGreaterThan(out.indexOf('t4'));
    expect(out.slice(6, 9)).toEqual(['t2', 't3', 't4']);
    expect(out.at(-1)).toBe('x1');
    expect(out).toHaveLength(hanTitles.length + hanPeople.length);
  });

  it('이름난 저자 판단 — 서로 다른 책 수', () => {
    expect(famousPersonType('한강', hanPeople, null)).toBe('book');
    expect(famousPersonType('한강', hanPeople.slice(0, 3), null)).toBeNull();
    // 이름 일부만 맞는 저자("한강희")는 셈하지 않음
    const partial = hanPeople.map((b) => bk(b.sourceId, b.title, '한강희', '한강'));
    expect(famousPersonType('한강', partial, null)).toBeNull();
  });

  it('흔한 단어 제목("사랑") — 같은 이름 저자가 책 1권이면 그대로', () => {
    const titles = [
      bk('a', '사랑', '김가', '사랑'),
      bk('b', '사랑', '이나', '사랑'),
      bk('c', '사랑의 기술', '프롬', '사랑'),
    ];
    const people = [bk('d', '마음이 너무 많았던 날들', '사랑', '사랑')];
    expect(ids(mergeSearchResults('사랑', titles, people, normalizeTitle, 'book', null))).toEqual([
      'a',
      'b',
      'd',
      'c',
    ]);
  });

  const bong = { role: 'director' as const, name: '봉준호', tmdbId: 21684 };
  const song = { role: 'cast' as const, name: '송강호', tmdbId: 20738 };

  it('"봉준호" — 제목 일치가 없으면 기존 순서 그대로 (감독작 → 나머지)', () => {
    const titles = [mv('t', '봉준호의 영화 세계'), bk('b', '봉준호 되기', '누군가', '봉준호')];
    const people = [mv('1', '기생충', bong), mv('2', '살인의 추억', bong), mv('3', '마더', bong)];
    const out = ids(mergeSearchResults('봉준호', titles, people, normalizeTitle, 'movie', 3.4));
    expect(out).toEqual(['1', '2', '3', 't', 'b']);
  });

  it('"송강호" — 다큐 제목 "송강호" 가 있어도 그 뒤로 대표 출연작', () => {
    const titles = [mv('doc', '송강호'), mv('doc2', '송강호'), mv('t2', '송강호를 찾아서')];
    const people = [mv('1', '기생충', song), mv('2', '변호인', song), mv('3', '괴물', song)];
    const out = ids(mergeSearchResults('송강호', titles, people, normalizeTitle, 'movie', 2.6));
    expect(out).toEqual(['doc', '1', '2', '3', 'doc2', 't2']);
    // 인기가 낮은(무명) 동명이인이면 끌어올리지 않음 — 제목 일치 먼저
    const quiet = ids(mergeSearchResults('송강호', titles, people, normalizeTitle, 'book', 0.3));
    expect(quiet).toEqual(['doc', 'doc2', '1', '2', '3', 't2']);
  });

  it('"기생충" · "채식주의자" — 제목 일치 작품이 맨 위, 인물 검색어가 아니면 그대로', () => {
    const parasite = [
      mv('1', '기생충'),
      mv('2', '기생충: 흑백판'),
      bk('b', '기생충 이야기', '서민', '기생충'),
    ];
    expect(ids(mergeSearchResults('기생충', parasite, [], normalizeTitle, 'book', null))).toEqual([
      '1',
      '2',
      'b',
    ]);
    const veg = [
      bk('v1', '채식주의자', '한강', '채식주의자'),
      bk('v2', '채식주의자의 식탁', '누군가', '채식주의자'),
    ];
    expect(ids(mergeSearchResults('채식주의자', veg, [], normalizeTitle, 'book', null))).toEqual([
      'v1',
      'v2',
    ]);
  });
});

describe('shouldWarmUpSearch — 검색 함수 미리 깨우기', () => {
  it('처음이거나 간격이 지났으면 깨움, 그 안이면 안 깨움', () => {
    expect(shouldWarmUpSearch(null, 1_000)).toBe(true);
    expect(shouldWarmUpSearch(1_000, 1_000 + SEARCH_WARM_UP_GAP_MS - 1)).toBe(false);
    expect(shouldWarmUpSearch(1_000, 1_000 + SEARCH_WARM_UP_GAP_MS)).toBe(true);
  });
});
