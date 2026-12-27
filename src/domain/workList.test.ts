import { describe, expect, it } from 'vitest';

import { genreName } from './genre';
import {
  activeFilterCount,
  applyListQuery,
  collectPeople,
  DEFAULT_TABS,
  EMPTY_FILTER,
  filterChips,
  filterWorks,
  matchesFilter,
  matchesText,
  matchingPreset,
  periodPreset,
  setPeriodEnd,
  removeChip,
  rowDateLabel,
  rowMeta,
  searchPeople,
  sortWorks,
  defaultSortDir,
  statusTabLabel,
  toggleIn,
  type ListFilter,
  type WorkListItem,
} from './workList';

const item = (over: Partial<WorkListItem>): WorkListItem => ({
  workId: 'w',
  type: 'book',
  title: '제목',
  originalTitle: null,
  creators: [],
  publisher: null,
  genres: [],
  releaseDate: null,
  coverUrl: null,
  palette: null,
  latestRecordId: 'r',
  latestRound: 1,
  status: 'done',
  rating: null,
  statusDate: null,
  roundCount: 1,
  reviewCount: 0,
  quoteCount: 0,
  firstRecordedAt: '2026-01-01T00:00:00Z',
  lastActivityAt: '2026-01-01T00:00:00Z',
  roundDates: [],
  tags: [],
  ...over,
});

const f = (over: Partial<ListFilter>): ListFilter => ({ ...EMPTY_FILTER, ...over });

describe('탭', () => {
  const items = [
    item({ workId: 'm1', type: 'movie', status: 'done' }),
    item({ workId: 'm2', type: 'movie', status: 'planned' }),
    item({ workId: 'b1', type: 'book', status: 'in_progress' }),
  ];
  const ids = (tabs: Parameters<typeof filterWorks>[1]['tabs']) =>
    filterWorks(items, { tabs, filter: EMPTY_FILTER, text: '', serverMatches: null }).map(
      (i) => i.workId,
    );

  it('범위와 상태가 함께 걸림', () => {
    expect(ids(DEFAULT_TABS)).toEqual(['m1', 'm2', 'b1']);
    expect(ids({ scope: 'movie', status: 'all' })).toEqual(['m1', 'm2']);
    expect(ids({ scope: 'all', status: 'in_progress' })).toEqual(['b1']);
    expect(ids({ scope: 'book', status: 'done' })).toEqual([]);
  });

  it('상태 탭 문구는 범위에 따라', () => {
    expect(statusTabLabel('all', 'in_progress')).toBe('진행 중');
    expect(statusTabLabel('movie', 'done')).toBe('봄');
    expect(statusTabLabel('book', 'planned')).toBe('읽을 예정');
    expect(statusTabLabel('book', 'all')).toBe('전체');
  });
});

describe('필터', () => {
  it('장르는 하나라도 겹치면', () => {
    const it1 = item({ genres: ['drama', 'romance'] });
    expect(matchesFilter(it1, f({ genres: ['romance', 'sf'] }))).toBe(true);
    expect(matchesFilter(it1, f({ genres: ['sf'] }))).toBe(false);
  });

  it('감독·작가·출판사 — 역할까지 같아야', () => {
    const book = item({ type: 'book', creators: ['한강'], publisher: '창비' });
    const movie = item({ type: 'movie', creators: ['봉준호'] });
    expect(matchesFilter(book, f({ people: [{ role: 'author', name: '한강' }] }))).toBe(true);
    expect(matchesFilter(book, f({ people: [{ role: 'publisher', name: '창비' }] }))).toBe(true);
    expect(matchesFilter(book, f({ people: [{ role: 'director', name: '한강' }] }))).toBe(false);
    expect(matchesFilter(movie, f({ people: [{ role: 'director', name: '봉준호' }] }))).toBe(true);
  });

  it('평점: 전체 범위면 평점 없는 작품도, 좁히면 빠짐', () => {
    const none = item({ rating: null });
    const four = item({ rating: 4 });
    expect(matchesFilter(none, EMPTY_FILTER)).toBe(true);
    expect(matchesFilter(none, f({ rating: { min: 0.5, max: 4.5 } }))).toBe(false);
    expect(matchesFilter(four, f({ rating: { min: 4, max: 5 } }))).toBe(true);
    expect(matchesFilter(four, f({ rating: { min: 4.5, max: 5 } }))).toBe(false);
    expect(matchesFilter(four, f({ rating: { min: 4, max: 4 } }))).toBe(true);
  });

  it('기간: 어느 회차든 현재 상태 날짜가 안에 있으면 (양끝 포함)', () => {
    const it1 = item({ roundDates: ['2024-03-01', '2026-11-30'] });
    expect(matchesFilter(it1, f({ from: '2026-01-01', to: '2026-12-31' }))).toBe(true);
    expect(matchesFilter(it1, f({ from: '2026-11-30', to: '2026-11-30' }))).toBe(true);
    expect(matchesFilter(it1, f({ from: '2025-01-01', to: '2025-12-31' }))).toBe(false);
    expect(matchesFilter(it1, f({ to: '2024-03-01' }))).toBe(true);
    expect(matchesFilter(item({ roundDates: [] }), f({ from: '2000-01-01' }))).toBe(false);
  });

  it('리뷰·문장·여러 번 체크', () => {
    const it1 = item({ reviewCount: 1, quoteCount: 0, roundCount: 2 });
    expect(matchesFilter(it1, f({ hasReview: true, multiRound: true }))).toBe(true);
    expect(matchesFilter(it1, f({ hasQuote: true }))).toBe(false);
    expect(matchesFilter(item({ roundCount: 1 }), f({ multiRound: true }))).toBe(false);
  });

  it('적용 개수는 조건 종류별로', () => {
    expect(activeFilterCount(EMPTY_FILTER)).toBe(0);
    expect(
      activeFilterCount(
        f({ genres: ['drama', 'sf'], from: '2026-01-01', rating: { min: 3, max: 5 } }),
      ),
    ).toBe(3);
  });

  it('칩을 만들고 하나씩 해제', () => {
    const filter = f({
      genres: ['drama', 'sf'],
      people: [{ role: 'author', name: '한강' }],
      rating: { min: 4, max: 5 },
      from: '2026-01-01',
      to: '2026-12-31',
      hasQuote: true,
    });
    const chips = filterChips(filter, genreName);
    expect(chips.map((c) => c.label)).toEqual([
      '드라마',
      'SF',
      '한강',
      '★ 4.0–5.0',
      '2026.01.01 – 2026.12.31',
      '문장 있음',
    ]);
    let next = filter;
    for (const c of chips) next = removeChip(next, c.key);
    expect(next).toEqual(EMPTY_FILTER);
    expect(removeChip(filter, 'genre:drama').genres).toEqual(['sf']);
  });

  it('toggleIn', () => {
    expect(toggleIn(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleIn(['a', 'b'], 'a')).toEqual(['b']);
  });
});

describe('사람 검색', () => {
  const items = [
    item({ type: 'book', creators: ['한강'], publisher: '창비' }),
    item({ type: 'book', creators: ['한강'], publisher: '문학동네' }),
    item({ type: 'movie', creators: ['봉준호'] }),
  ];

  it('작품 수 많은 순으로 모음', () => {
    const people = collectPeople(items);
    expect(people[0]).toEqual({ role: 'author', name: '한강', count: 2 });
    expect(people).toHaveLength(4);
  });

  it('검색어가 있어야 보이고, 고른 사람은 빠짐', () => {
    const people = collectPeople(items);
    expect(searchPeople(people, '')).toEqual([]);
    expect(searchPeople(people, '봉').map((p) => p.name)).toEqual(['봉준호']);
    expect(searchPeople(people, '한', [{ role: 'author', name: '한강' }])).toEqual([]);
  });
});

describe('내 기록 검색', () => {
  const it1 = item({ workId: 'w1', title: '소년이 온다', creators: ['한강'] });
  it('제목·작가는 바로, 리뷰·문장은 서버 결과로', () => {
    expect(matchesText(it1, '', null)).toBe(true);
    expect(matchesText(it1, '소년 이', null)).toBe(true);
    expect(matchesText(it1, '한강', null)).toBe(true);
    expect(matchesText(it1, '광주', null)).toBe(false);
    expect(matchesText(it1, '광주', new Set(['w1']))).toBe(true);
  });
});

describe('정렬', () => {
  const items = [
    item({
      workId: 'a',
      title: '나',
      rating: 3,
      statusDate: '2026-05-01',
      releaseDate: '2001-01-01',
      firstRecordedAt: '2026-01-03T00:00:00Z',
      lastActivityAt: '2026-02-01T00:00:00Z',
    }),
    item({
      workId: 'b',
      title: '가',
      rating: null,
      statusDate: null,
      releaseDate: null,
      firstRecordedAt: '2026-01-02T00:00:00Z',
      lastActivityAt: '2026-03-01T00:00:00Z',
    }),
    item({
      workId: 'c',
      title: '다',
      rating: 4.5,
      statusDate: '2026-06-01',
      releaseDate: '1999-01-01',
      firstRecordedAt: '2026-01-01T00:00:00Z',
      lastActivityAt: '2026-01-01T00:00:00Z',
    }),
  ];
  const order = (s: Parameters<typeof sortWorks>[1]) => sortWorks(items, s).map((i) => i.workId);

  it('6종', () => {
    expect(order('recent')).toEqual(['b', 'a', 'c']);
    expect(order('date')).toEqual(['c', 'a', 'b']); // 날짜 없음은 맨 뒤
    expect(order('title')).toEqual(['b', 'a', 'c']); // 가나다
    expect(order('rating')).toEqual(['c', 'a', 'b']); // 평점 없음은 맨 뒤
    expect(order('release')).toEqual(['a', 'c', 'b']);
    expect(order('created')).toEqual(['a', 'b', 'c']);
  });

  it('같은 값이면 제목순, 원본은 그대로', () => {
    const same = [item({ workId: 'x', title: '하' }), item({ workId: 'y', title: '가' })];
    expect(sortWorks(same, 'rating').map((i) => i.workId)).toEqual(['y', 'x']);
    expect(same[0].workId).toBe('x');
  });

  it('숫자가 든 제목은 숫자 크기대로', () => {
    const nums = [item({ workId: '1', title: '해리 10' }), item({ workId: '2', title: '해리 2' })];
    expect(sortWorks(nums, 'title').map((i) => i.workId)).toEqual(['2', '1']);
  });

  it('W17 열 정렬: 방향을 뒤집어도 값 없는 작품은 맨 뒤', () => {
    const dirOrder = (s: Parameters<typeof sortWorks>[1], d: 'asc' | 'desc') =>
      sortWorks(items, s, d).map((i) => i.workId);
    expect(dirOrder('date', 'asc')).toEqual(['a', 'c', 'b']);
    expect(dirOrder('rating', 'asc')).toEqual(['a', 'c', 'b']);
    expect(dirOrder('title', 'desc')).toEqual(['c', 'a', 'b']);
    expect(defaultSortDir('title')).toBe('asc');
    expect(defaultSortDir('date')).toBe('desc');
  });

  it('W17 회차 수 · 리뷰 수 · 문장 수', () => {
    const rows = [
      item({ workId: 'p', title: '가', roundCount: 1, reviewCount: 2, quoteCount: 3 }),
      item({ workId: 'q', title: '나', roundCount: 3, reviewCount: 0, quoteCount: 1 }),
    ];
    expect(sortWorks(rows, 'rounds').map((i) => i.workId)).toEqual(['q', 'p']);
    expect(sortWorks(rows, 'reviews').map((i) => i.workId)).toEqual(['p', 'q']);
    expect(sortWorks(rows, 'reviews', 'asc').map((i) => i.workId)).toEqual(['q', 'p']);
    expect(sortWorks(rows, 'quotes', 'asc').map((i) => i.workId)).toEqual(['q', 'p']);
  });
});

describe('1,000건', () => {
  const genres = ['drama', 'romance', 'sf', 'novel', 'essay'] as const;
  const many = Array.from({ length: 1000 }, (_, i) =>
    item({
      workId: `w${i}`,
      type: i % 2 ? 'movie' : 'book',
      title: `작품 ${i}`,
      creators: [`사람 ${i % 37}`],
      genres: [genres[i % genres.length]],
      rating: i % 3 ? (i % 10) / 2 + 0.5 : null,
      status: (['planned', 'in_progress', 'done'] as const)[i % 3],
      statusDate: `2026-${String((i % 12) + 1).padStart(2, '0')}-01`,
      roundDates: [`2026-${String((i % 12) + 1).padStart(2, '0')}-01`],
      reviewCount: i % 4,
      lastActivityAt: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString(),
    }),
  );

  it('필터+정렬이 한 프레임(16ms) 안에', () => {
    const q = {
      tabs: DEFAULT_TABS,
      filter: f({ genres: ['drama', 'sf'], rating: { min: 2, max: 5 }, hasReview: true }),
      sort: 'title' as const,
      text: '작품',
      serverMatches: null,
    };
    applyListQuery(many, q); // 워밍업
    const t = performance.now();
    const out = applyListQuery(many, q);
    expect(performance.now() - t).toBeLessThan(16);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((i) => i.reviewCount > 0)).toBe(true);
  });
});

describe('행 표시', () => {
  it('날짜 없으면 "날짜 없음"', () => {
    expect(rowDateLabel({ statusDate: '2026-12-01' })).toBe('2026.12.01');
    expect(rowDateLabel({ statusDate: null })).toBe('날짜 없음');
  });
  it('메타', () => {
    expect(
      rowMeta(
        { type: 'book', creators: ['한강'], publisher: '창비', genres: ['novel'] },
        genreName,
      ),
    ).toBe('한강 · 창비 · 소설');
    expect(rowMeta({ type: 'movie', creators: [], publisher: null, genres: [] }, genreName)).toBe(
      '',
    );
  });
});

describe('기간 빠른 선택', () => {
  it('오늘 기준', () => {
    expect(periodPreset('thisYear', '2026-12-06')).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(periodPreset('lastYear', '2026-12-06')).toEqual({
      from: '2025-01-01',
      to: '2025-12-31',
    });
    expect(periodPreset('thisMonth', '2028-02-10')).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    });
    expect(periodPreset('last3Months', '2026-02-10')).toEqual({
      from: '2025-12-01',
      to: '2026-02-28',
    });
  });

  it('같은 기간이면 그 빠른 선택', () => {
    expect(matchingPreset('2026-01-01', '2026-12-31', '2026-12-06')).toBe('thisYear');
    expect(matchingPreset('2026-01-02', '2026-12-31', '2026-12-06')).toBeNull();
    expect(matchingPreset(null, null, '2026-12-06')).toBeNull();
  });

  it('시작·끝 순서를 지킴', () => {
    expect(setPeriodEnd({ from: null, to: '2026-03-01' }, 'from', '2026-05-01')).toEqual({
      from: '2026-05-01',
      to: '2026-05-01',
    });
    expect(setPeriodEnd({ from: '2026-05-01', to: null }, 'to', '2026-01-01')).toEqual({
      from: '2026-01-01',
      to: '2026-01-01',
    });
    expect(setPeriodEnd({ from: '2026-01-01', to: null }, 'to', '2026-02-01')).toEqual({
      from: '2026-01-01',
      to: '2026-02-01',
    });
  });
});

describe('태그 필터', () => {
  const a = item({ workId: 'a', tags: ['인생책', 'SF'] });
  const b = item({ workId: 'b', tags: [] });
  it('고른 태그 중 하나라도 붙은 작품만', () => {
    expect(matchesFilter(a, f({ tags: ['SF'] }))).toBe(true);
    expect(matchesFilter(b, f({ tags: ['SF'] }))).toBe(false);
    expect(matchesFilter(b, f({ tags: [] }))).toBe(true);
  });
  it('칩은 #태그, 지우면 그 태그만 빠짐 (태그 안의 : 도 그대로)', () => {
    const filter = f({ tags: ['a:b', 'SF'] });
    expect(filterChips(filter, (g) => g)).toEqual([
      { key: 'tag:a:b', label: '#a:b' },
      { key: 'tag:SF', label: '#SF' },
    ]);
    expect(removeChip(filter, 'tag:a:b').tags).toEqual(['SF']);
    expect(activeFilterCount(filter)).toBe(1);
  });
});
