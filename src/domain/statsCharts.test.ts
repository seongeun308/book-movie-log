import { describe, expect, it } from 'vitest';

import { periodOf } from './calendar';
import { allPeriodLabel } from './stats';
import {
  bucketOf,
  firstRecordLong,
  formatMinutes,
  formatPages,
  genreDonut,
  initialPoint,
  genreMix,
  momentsOf,
  pointText,
  ratingHistogram,
  representativeRatings,
  sharedGenres,
  summaryOf,
  tasteKeywords,
  topPeople,
  traceText,
  trendPoints,
  yearBars,
  yearPeriod,
  type GenreRow,
  type StatsAllTime,
  type StatsOverview,
} from './statsCharts';

describe('대표 평점 (결정 #8 · SCREENS 110행)', () => {
  it('작품마다 평점 있는 가장 최근 회차 하나', () => {
    const m = representativeRatings([
      { workId: 'a', round: 1, rating: 3 },
      { workId: 'a', round: 2, rating: 5 },
      { workId: 'b', round: 2, rating: null }, // 다시 보는 중 — 앞 회차 평점을 씀
      { workId: 'b', round: 1, rating: 4 },
      { workId: 'c', round: 1, rating: null },
      { workId: 'd', round: 3, rating: 2 },
      { workId: 'd', round: 1, rating: 5 }, // 순서와 상관없이 회차가 큰 쪽
    ]);
    expect(Object.fromEntries(m)).toEqual({ a: 5, b: 4, c: null, d: 2 });
  });

  it('여러 번 본 작품도 분포·평균에는 한 번', () => {
    const reps = representativeRatings([
      { workId: 'a', round: 1, rating: 1 },
      { workId: 'a', round: 2, rating: 5 },
      { workId: 'b', round: 1, rating: 4 },
    ]);
    const rows = [...reps.values()].map((rating) => ({
      type: 'movie' as const,
      rating: rating!,
      n: 1,
    }));
    expect(ratingHistogram(rows, 'all').average).toBe(4.5);
    expect(ratingHistogram(rows, 'all').total).toBe(2);
  });
});

const overview: StatsOverview = {
  totals: [
    { type: 'movie', rounds: 42, works: 40, minutes: 5237, pages: 0, readDays: null },
    { type: 'book', rounds: 51, works: 50, minutes: 0, pages: 17767, readDays: 15.2 },
  ],
  timeline: [],
  genres: [],
  people: [],
  ratings: [
    { type: 'movie', rating: 5, n: 2 },
    { type: 'movie', rating: 3, n: 2 },
    { type: 'book', rating: 0.5, n: 1 },
  ],
  fiveStar: [],
};

describe('요약 카드', () => {
  it('범위별 평균 평점, 시간·쪽수', () => {
    expect(summaryOf(overview, 'movie').avgRating).toBe(4);
    expect(summaryOf(overview, 'all').avgRating).toBe(3.3);
    expect(summaryOf(overview, 'book')).toMatchObject({
      book: { rounds: 51, pages: 17767, readDays: 15.2 },
      ratedWorks: 1,
    });
    expect(summaryOf({ ...overview, totals: [], ratings: [] }, 'all')).toMatchObject({
      movie: { rounds: 0, minutes: 0 },
      avgRating: null,
    });
  });

  it('시간·쪽수 글자', () => {
    expect(formatMinutes(45)).toBe('45분');
    expect(formatMinutes(120)).toBe('2시간');
    expect(formatMinutes(200)).toBe('3시간 20분');
    expect(formatMinutes(5237)).toBe('87시간');
    expect(formatMinutes(120_000)).toBe('2,000시간');
    expect(formatPages(17767)).toBe('17,767쪽');
  });
});

describe('기록 추이', () => {
  it('묶음 단위', () => {
    expect([bucketOf('week'), bucketOf('month'), bucketOf('year'), bucketOf('all')]).toEqual([
      'day',
      'day',
      'month',
      'year',
    ]);
  });

  it('올해는 이번 달에서 끝, 빈 달은 0', () => {
    const pts = trendPoints(
      [
        { bucket: '2026-01-01', type: 'movie', n: 4 },
        { bucket: '2026-03-01', type: 'book', n: 2 },
        { bucket: '2026-03-01', type: 'movie', n: 1 },
      ],
      periodOf('year', '2026-03-15'),
      '2026-03-15',
    );
    expect(pts.map((p) => p.label)).toEqual(['1월', '2월', '3월']);
    expect(pts[1]).toMatchObject({ movie: 0, book: 0 });
    expect(pts[2]).toMatchObject({ key: '2026-03-01', movie: 1, book: 2 });
  });

  it('지난해는 12달 모두, 이번 주는 오늘까지', () => {
    expect(trendPoints([], periodOf('year', '2025-05-01'), '2026-03-15')).toHaveLength(12);
    const week = trendPoints(
      [{ bucket: '2026-12-07', type: 'book', n: 1 }],
      periodOf('week', '2026-12-08'),
      '2026-12-08',
    );
    expect(week.map((p) => p.key)).toEqual(['2026-12-06', '2026-12-07', '2026-12-08']);
    expect(week[1]).toMatchObject({ label: '12.7', book: 1 });
  });

  it('월 경계 넘는 날짜도 이어짐', () => {
    const m = trendPoints([], periodOf('month', '2026-02-10'), '2026-12-08');
    expect(m).toHaveLength(28);
    expect(m.at(-1)?.key).toBe('2026-02-28');
  });

  it('처음 고른 점은 기록이 있는 마지막 칸', () => {
    const at = (key: string, movie: number, book: number) => ({ key, label: key, movie, book });
    const pts = [at('a', 1, 0), at('b', 0, 2), at('c', 0, 0)];
    expect(initialPoint(pts, 'all')).toBe(1);
    expect(initialPoint(pts, 'movie')).toBe(0);
    expect(initialPoint([at('a', 0, 0), at('b', 0, 0)], 'all')).toBe(1);
    expect(initialPoint([], 'all')).toBe(-1);
  });

  it('점 설명', () => {
    const p = { key: '2026-11-01', label: '11월', movie: 4, book: 2 };
    expect(pointText(p, 'all', 'year')).toBe('11월 · 영화 4편 · 책 2권');
    expect(pointText(p, 'book', 'year')).toBe('11월 · 책 2권');
    expect(pointText({ ...p, key: '2026-11-03' }, 'movie', 'month')).toBe('11월 3일 · 영화 4편');
  });
});

const genres: GenreRow[] = [
  { genre: 'drama', type: 'movie', n: 9 },
  { genre: 'thriller', type: 'movie', n: 7 },
  { genre: 'sf', type: 'movie', n: 5 },
  { genre: 'action', type: 'movie', n: 3 },
  { genre: 'romance', type: 'movie', n: 2 },
  { genre: 'history', type: 'movie', n: 1 },
  { genre: 'etc', type: 'movie', n: 3 },
  { genre: 'novel', type: 'book', n: 10 },
  { genre: 'sf', type: 'book', n: 4 },
  { genre: 'drama', type: 'book', n: 1 },
];

describe('장르 시각화 규칙 (SCREENS 142행)', () => {
  it('도넛: 상위 4개 + 기타, 최대 5조각, 비율 합 1', () => {
    const d = genreDonut(genres, 'movie');
    expect(d.map((s) => s.genre)).toEqual(['drama', 'thriller', 'sf', 'action', 'etc']);
    expect(d.at(-1)).toMatchObject({ name: '기타', n: 6 }); // 로맨스 2 + 역사 1 + 기타 3
    expect(d.reduce((s, x) => s + x.ratio, 0)).toBeCloseTo(1);
  });

  it('도넛: 장르가 적으면 기타 조각 없음', () => {
    expect(genreDonut(genres, 'book').map((s) => s.genre)).toEqual(['novel', 'sf', 'drama']);
    expect(genreDonut([], 'book')).toEqual([]);
  });

  it('같이 있는 장르: 영화·책 모두 있는 것만, 많은 순', () => {
    expect(sharedGenres(genres).map((g) => [g.genre, g.movie, g.book])).toEqual([
      ['drama', 9, 1],
      ['sf', 5, 4],
    ]);
  });

  it('장르별 영화/책 비율(09-1): 기타는 맨 뒤', () => {
    const mix = genreMix(genres);
    expect(mix.slice(0, 2).map((g) => g.genre)).toEqual(['drama', 'novel']); // 10 · 10 같으면 id 순
    expect(mix.at(-1)?.genre).toBe('etc');
  });

  it('취향 키워드: 범위 안 상위 3개, 기타 제외', () => {
    expect(tasteKeywords(genres, 'all')).toEqual(['드라마', '소설', 'SF']);
    expect(tasteKeywords(genres, 'book')).toEqual(['소설', 'SF', '드라마']);
    expect(tasteKeywords([{ genre: 'etc', type: 'book', n: 3 }], 'all')).toEqual([]);
  });
});

describe('감독·작가', () => {
  it('역할별, 두 작품 이상만', () => {
    const rows = [
      { role: 'director' as const, name: '봉준호', n: 3 },
      { role: 'director' as const, name: '박찬욱', n: 1 },
      { role: 'author' as const, name: '한강', n: 2 },
    ];
    expect(topPeople(rows, 'director').map((p) => p.name)).toEqual(['봉준호']);
    expect(topPeople(rows, 'author').map((p) => p.name)).toEqual(['한강']);
  });
});

describe('평점 분포', () => {
  it('0.5~5.0 열 칸, 범위 필터', () => {
    const h = ratingHistogram(overview.ratings, 'movie');
    expect(h.bins).toHaveLength(10);
    expect(h.bins[9]).toEqual({ rating: 5, n: 2 });
    expect(h.bins[0]).toEqual({ rating: 0.5, n: 0 });
    expect(h.max).toBe(2);
    expect(ratingHistogram([], 'all')).toMatchObject({ total: 0, average: null, max: 0 });
  });
});

describe('09-1 전체 기간', () => {
  it('연도별 막대: 첫 해부터 올해까지 빈 해 채움, 올해 표시', () => {
    const bars = yearBars(
      [
        { bucket: '2023-01-01', type: 'movie', n: 3 },
        { bucket: '2025-01-01', type: 'book', n: 2 },
        { bucket: '2025-01-01', type: 'movie', n: 1 },
      ],
      '2026-12-08',
    );
    expect(bars.map((b) => [b.year, b.total, b.current])).toEqual([
      [2023, 3, false],
      [2024, 0, false],
      [2025, 3, false],
      [2026, 0, true],
    ]);
    expect(yearBars([], '2026-12-08')).toEqual([]);
  });

  it('막대 → 그해 연간', () => {
    expect(yearPeriod(2024)).toEqual({ view: 'year', from: '2024-01-01', to: '2024-12-31' });
  });

  it('W16 머리 글자', () => {
    expect(firstRecordLong('2019-08-01', '2026-11-15')).toBe(
      '2019년 8월 1일 첫 기록부터 · 7년 3개월',
    );
    expect(firstRecordLong(null, '2026-11-15')).toBe('전체 기간');
    expect(allPeriodLabel('2019-08-01', '2026-11-15')).toBe('2019.08 첫 기록부터 · 7년 3개월');
  });

  const all: StatsAllTime = {
    firstDate: '2019-08-01',
    reviews: 253,
    quotes: 1449,
    milestones: [
      { nth: 1, workId: 'w1', type: 'book', title: '첫 책', date: '2019-08-01' },
      { nth: 100, workId: 'w2', type: 'movie', title: '백 번째', date: '2021-03-04' },
      { nth: 200, workId: 'w3', type: 'book', title: '이백 번째', date: '2023-05-06' },
    ],
    revisited: [],
    longest: {
      workId: 'w4',
      title: '긴 책',
      startedDate: '2024-01-01',
      finishedDate: '2024-03-01',
      days: 61,
    },
    busiest: { date: '2025-12-25', n: 3, movie: 2, book: 1 },
  };

  it('기록의 순간들 순서', () => {
    expect(momentsOf(all).map((m) => m.label)).toEqual([
      '첫 기록',
      '100번째 기록',
      '가장 오래 읽은 책',
      '하루에 가장 많이 본 날',
      '200번째 기록',
    ]);
    expect(momentsOf(all)[2]?.sub).toBe('61일 · 2024.01.01 – 2024.03.01');
    expect(momentsOf(all)[3]).toMatchObject({
      title: '12월 25일 · 3개',
      sub: '2025년 · 영화 2편 · 책 1권',
    });
  });

  it('하루 한 개뿐이면 "가장 많이 본 날"은 뺌, 범위 영화면 책 순간 뺌', () => {
    const one = { ...all, busiest: { date: '2025-12-25', n: 1, movie: 1, book: 0 } };
    expect(momentsOf(one).some((m) => m.key === 'busiest')).toBe(false);
    expect(momentsOf(all, 'movie')).toEqual([]);
  });

  it('남긴 기록', () => {
    expect(traceText(all)).toBe('리뷰 253 · 문장 1,449');
  });
});
