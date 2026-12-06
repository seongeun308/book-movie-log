import { describe, expect, it } from 'vitest';

import {
  allPeriodLabel,
  canGoNext,
  compareCounts,
  countFor,
  dailyIndex,
  dayCountLabel,
  doneCounts,
  firstDoneDate,
  inProgressFirst,
  libraryOrder,
  nextRandomIndex,
  roundBadge,
  shiftStatsPeriod,
  statsPeriodOf,
  unitFor,
  type DoneRound,
} from './stats';

const rounds: DoneRound[] = [
  { type: 'movie', finishedDate: '2026-12-01' },
  { type: 'movie', finishedDate: '2026-12-06' },
  { type: 'book', finishedDate: '2026-12-05' },
  { type: 'book', finishedDate: '2026-11-30' },
  { type: 'movie', finishedDate: '2026-11-10' },
  { type: 'book', finishedDate: '2025-12-24' },
  { type: 'book', finishedDate: null },
];

describe('기간', () => {
  it('주·월·년은 캘린더와 같은 경계, 전체는 하나', () => {
    expect(statsPeriodOf('week', '2026-12-06')).toEqual({
      view: 'week',
      from: '2026-12-06',
      to: '2026-12-12',
    });
    expect(statsPeriodOf('month', '2026-12-06')).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(statsPeriodOf('all', '2026-12-06')).toEqual({ view: 'all' });
  });

  it('이전 기간으로 이동, 전체는 그대로', () => {
    expect(shiftStatsPeriod(statsPeriodOf('month', '2026-01-15'), -1)).toMatchObject({
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(shiftStatsPeriod({ view: 'all' }, -1)).toEqual({ view: 'all' });
  });

  it('오늘이 든 기간에서는 앞으로 못 감', () => {
    expect(canGoNext(statsPeriodOf('month', '2026-12-06'), '2026-12-06')).toBe(false);
    expect(canGoNext(statsPeriodOf('month', '2026-11-06'), '2026-12-06')).toBe(true);
    expect(canGoNext({ view: 'all' }, '2026-12-06')).toBe(false);
  });
});

describe('완료 수', () => {
  it('기간 안 완료일만 회차별로 셈 (양 끝 포함)', () => {
    expect(doneCounts(rounds, statsPeriodOf('month', '2026-12-06'))).toEqual({
      movie: 2,
      book: 1,
      total: 3,
    });
    expect(doneCounts(rounds, statsPeriodOf('month', '2026-11-01'))).toEqual({
      movie: 1,
      book: 1,
      total: 2,
    });
  });

  it('전체는 날짜 없는 완료도 포함 (§2.1)', () => {
    expect(doneCounts(rounds, { view: 'all' })).toEqual({ movie: 3, book: 4, total: 7 });
  });

  it('주 경계: 일~토', () => {
    // 2026-11-29(일) ~ 12-05(토)
    expect(doneCounts(rounds, statsPeriodOf('week', '2026-12-02')).total).toBe(3);
  });

  it('범위별 숫자와 단위', () => {
    const c = { movie: 2, book: 1, total: 3 };
    expect(countFor(c, 'all')).toBe(3);
    expect(countFor(c, 'book')).toBe(1);
    expect(unitFor('movie')).toBe('편');
    expect(unitFor('book')).toBe('권');
    expect(unitFor('all')).toBe('개');
  });
});

describe('이전 기간 대비', () => {
  it('많음·적음·같음', () => {
    expect(compareCounts(3, 1, 'month', '편')).toEqual({ delta: 2, text: '지난달보다 2편 많아요' });
    expect(compareCounts(0, 2, 'week', '권')).toEqual({ delta: -2, text: '지난주보다 2권 적어요' });
    expect(compareCounts(4, 4, 'year', '개')).toEqual({ delta: 0, text: '작년과 같아요' });
  });

  it('둘 다 0이면 비교 안 함', () => {
    expect(compareCounts(0, 0, 'month', '편')).toBeNull();
  });
});

describe('전체 기간 머리', () => {
  it('첫 기록부터 경과', () => {
    expect(firstDoneDate(rounds)).toBe('2025-12-24');
    expect(allPeriodLabel('2019-08-20', '2026-11-26')).toBe('2019.08 첫 기록부터 · 7년 3개월');
    expect(allPeriodLabel('2026-11-20', '2026-12-06')).toBe('2026.11 첫 기록부터');
    expect(allPeriodLabel('2025-12-06', '2026-12-06')).toBe('2025.12 첫 기록부터 · 1년');
    expect(allPeriodLabel(null, '2026-12-06')).toBe('전체 기간');
  });
});

describe('홈', () => {
  it('진행 중만, 최근 시작한 것부터, 날짜 없는 건 뒤로', () => {
    const items = [
      { status: 'in_progress' as const, statusDate: '2026-11-01', title: '가' },
      { status: 'done' as const, statusDate: '2026-12-01', title: '나' },
      { status: 'in_progress' as const, statusDate: null, title: '다' },
      { status: 'in_progress' as const, statusDate: '2026-12-03', title: '라' },
    ];
    expect(inProgressFirst(items).map((i) => i.title)).toEqual(['라', '가', '다']);
  });

  it('N일째 — 시작일 포함', () => {
    expect(dayCountLabel('2026-12-06', '2026-12-06')).toBe('1일째');
    expect(dayCountLabel('2026-11-25', '2026-12-06')).toBe('12일째');
    expect(dayCountLabel(null, '2026-12-06')).toBeNull();
    expect(dayCountLabel('2026-12-07', '2026-12-06')).toBeNull();
  });

  it('오늘의 문장 — 같은 날 같은 카드, 범위 안', () => {
    const a = dailyIndex('2026-12-06', 7);
    expect(a).toBe(dailyIndex('2026-12-06', 7));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(7);
    expect(dailyIndex('2026-12-06', 0)).toBe(-1);
    const days = new Set(
      Array.from({ length: 10 }, (_, i) =>
        dailyIndex(`2026-12-${String(i + 1).padStart(2, '0')}`, 5),
      ),
    );
    expect(days.size).toBeGreaterThan(1);
  });

  it('탭하면 지금과 다른 카드', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const n = nextRandomIndex(2, 5, () => r);
      expect(n).not.toBe(2);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(5);
    }
    expect(nextRandomIndex(0, 1)).toBe(0);
  });
});

describe('서재', () => {
  it('회차 배지는 2회 이상만', () => {
    expect(roundBadge(1)).toBeNull();
    expect(roundBadge(3)).toBe('3회차');
  });

  it('최근 활동순', () => {
    const items = [
      { lastActivityAt: '2026-12-01T00:00:00Z', title: 'b' },
      { lastActivityAt: '2026-12-05T00:00:00Z', title: 'a' },
      { lastActivityAt: '2026-12-01T00:00:00Z', title: 'a' },
    ];
    expect(libraryOrder(items).map((i) => i.title + i.lastActivityAt.slice(8, 10))).toEqual([
      'a05',
      'a01',
      'b01',
    ]);
  });
});
