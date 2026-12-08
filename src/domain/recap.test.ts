import { describe, expect, it } from 'vitest';

import {
  buildYearRecap,
  defaultRecapYear,
  recapCountLine,
  recapYears,
  type RecapRound,
  type RecapWork,
} from './recap';

const work = (
  workId: string,
  type: 'movie' | 'book',
  extra: Partial<RecapWork> = {},
): RecapWork => ({
  workId,
  type,
  title: workId.toUpperCase(),
  genres: [],
  palette: null,
  ...extra,
});

const round = (
  workId: string,
  type: 'movie' | 'book',
  finishedDate: string | null,
  extra: Partial<RecapRound> = {},
): RecapRound => ({
  workId,
  type,
  finishedDate,
  round: 1,
  startedDate: null,
  rating: null,
  ...extra,
});

const WORKS = [
  work('m1', 'movie', { genres: ['drama', 'romance'], palette: ['#112233', '#445566'] }),
  work('m2', 'movie', { genres: ['drama'] }),
  work('b1', 'book', { genres: ['novel', 'drama'], pageCount: 300 }),
  work('b2', 'book', { genres: ['essay'], pageCount: 200 }),
];

describe('buildYearRecap', () => {
  const rounds = [
    round('m1', 'movie', '2026-03-02', { rating: 4 }),
    round('m1', 'movie', '2026-11-20', { round: 2, rating: 4.5 }),
    round('m2', 'movie', '2026-03-15', { rating: 5 }),
    round('b1', 'book', '2026-07-10', { startedDate: '2026-06-01', rating: 3.5 }),
    round('b2', 'book', '2026-03-30', { startedDate: '2026-03-25' }),
    round('b2', 'book', '2025-12-30'), // 지난해
    round('m2', 'movie', null), // 날짜 없음 — 어느 해에도 넣지 않음
    round('gone', 'movie', '2026-05-01'), // 지워진 작품
  ];
  const r = buildYearRecap(2026, rounds, WORKS);

  it('완료 수는 회차마다, 작품 수는 따로', () => {
    expect([r.movies, r.books, r.total]).toEqual([3, 2, 5]);
    expect([r.movieWorks, r.bookWorks]).toEqual([2, 2]);
    expect(r.rewatches).toBe(1);
    expect(recapCountLine(r)).toBe('영화 3편 · 책 2권');
  });

  it('월별 흐름과 가장 많이 끝낸 달', () => {
    expect(r.months[2]).toEqual({ month: 3, movie: 2, book: 1 });
    expect(r.months[10]).toEqual({ month: 11, movie: 1, book: 0 });
    expect(r.busiestMonth).toEqual({ month: 3, n: 3 });
  });

  it('장르는 작품마다 한 번', () => {
    expect(r.genres).toEqual([
      { genre: 'drama', n: 3 },
      { genre: 'essay', n: 1 },
      { genre: 'novel', n: 1 },
    ]);
  });

  it('별점 높은 순 — 작품의 그해 마지막 평점', () => {
    expect(r.topRated.map((x) => [x.workId, x.rating])).toEqual([
      ['m2', 5],
      ['m1', 4.5],
      ['b1', 3.5],
    ]);
  });

  it('가장 오래 걸린 책 (시작일 · 완료일 포함 일수), 쪽수 합', () => {
    expect(r.longestBook).toEqual({ workId: 'b1', title: 'B1', days: 40 });
    expect(r.pages).toBe(500);
  });

  it('첫 · 마지막 기록과 끝낸 순서대로 타일', () => {
    expect(r.first).toEqual({ workId: 'm1', title: 'M1', date: '2026-03-02' });
    expect(r.last).toEqual({ workId: 'm1', title: 'M1', date: '2026-11-20' });
    expect(r.tiles.map((t) => t.workId)).toEqual(['m1', 'm2', 'b2', 'b1']);
    expect(r.tiles[0].color).toBe('#112233');
    expect(r.tiles[0].text).toBe('#FFFFFF');
  });

  it('기록이 없는 해', () => {
    const empty = buildYearRecap(2024, rounds, WORKS);
    expect(empty.total).toBe(0);
    expect(empty.busiestMonth).toBeNull();
    expect(empty.first).toBeNull();
    expect(recapCountLine(empty)).toBe('아직 끝낸 기록이 없어요');
  });
});

describe('해 고르기', () => {
  const rounds = [
    round('a', 'movie', '2024-05-01'),
    round('b', 'book', '2025-12-30'),
    round('c', 'book', null),
  ];

  it('기록이 있는 해 + 올해, 최근부터', () => {
    expect(recapYears(rounds, '2026-12-09')).toEqual([2026, 2025, 2024]);
  });

  it('주소로 받은 해가 먼저, 아니면 올해', () => {
    expect(defaultRecapYear('2024', rounds, '2026-12-09')).toBe(2024);
    expect(defaultRecapYear('2030', rounds, '2026-12-09')).toBe(2026);
    expect(defaultRecapYear(undefined, rounds, '2026-12-09')).toBe(2026);
  });

  it('1월에는 지난해 기록이 있으면 지난해', () => {
    expect(defaultRecapYear(undefined, rounds, '2026-01-05')).toBe(2025);
    expect(defaultRecapYear(undefined, [], '2026-01-05')).toBe(2026);
  });
});
