import { describe, expect, it } from 'vitest';

import {
  goalProgress,
  mismatchLabel,
  monthGoalProgress,
  paceHint,
  parseGoalTarget,
  progressLabel,
  projectedYearTotal,
  yearGoalLine,
  yearGoalMismatch,
  type Goal,
} from './goal';
import type { DoneRound } from './stats';

const goals: Goal[] = [
  { id: 'g1', year: 2026, month: null, type: 'book', target: 30 },
  { id: 'g2', year: 2026, month: null, type: 'movie', target: 4 },
  { id: 'g3', year: 2025, month: null, type: 'book', target: 10 },
];

const rounds: DoneRound[] = [
  { type: 'book', finishedDate: '2026-01-01' },
  { type: 'book', finishedDate: '2026-12-31' },
  // 같은 작품을 두 번 끝내도 회차마다 셈 (통계와 같은 규칙)
  { type: 'book', finishedDate: '2026-06-01' },
  { type: 'book', finishedDate: '2025-12-31' },
  // 날짜 없는 완료는 어느 해에도 넣지 않음
  { type: 'book', finishedDate: null },
  { type: 'movie', finishedDate: '2026-03-01' },
  { type: 'movie', finishedDate: '2026-03-02' },
  { type: 'movie', finishedDate: '2026-03-03' },
  { type: 'movie', finishedDate: '2026-03-04' },
  { type: 'movie', finishedDate: '2026-03-05' },
];

describe('goalProgress', () => {
  it('그해 완료 회차를 책 · 영화 순으로', () => {
    const [book, movie] = goalProgress(goals, rounds, 2026);
    expect(book).toEqual({
      type: 'book',
      target: 30,
      done: 3,
      ratio: 0.1,
      remaining: 27,
      achieved: false,
    });
    // 넘치면 막대는 1, 남은 수 0
    expect(movie).toMatchObject({ done: 5, ratio: 1, remaining: 0, achieved: true });
  });

  it('목표가 없는 해는 target null · ratio 0', () => {
    const [book, movie] = goalProgress(goals, rounds, 2025);
    expect(book).toMatchObject({ target: 10, done: 1 });
    expect(movie).toMatchObject({ target: null, done: 0, ratio: 0, achieved: false });
  });
});

describe('progressLabel', () => {
  it('목표 있으면 "3 / 30권", 없으면 "목표 없음"', () => {
    const [book] = goalProgress(goals, rounds, 2026);
    expect(progressLabel(book!)).toBe('3 / 30권');
    const [, movie] = goalProgress([], rounds, 2026);
    expect(progressLabel(movie!)).toBe('5편 · 목표 없음');
  });
});

describe('yearGoalLine', () => {
  it('목표 중 몇 권, 채우면 알려 주고, 목표가 없으면 완료 수만', () => {
    const [book, movie] = goalProgress(goals, rounds, 2026);
    expect(yearGoalLine(book!)).toBe('올해 30권 중 3권');
    expect(yearGoalLine(movie!)).toBe('올해 5편, 목표 4편을 채웠어요');
    const [, none] = goalProgress([], rounds, 2026);
    expect(yearGoalLine(none!)).toBe('올해 5편');
  });
});

describe('paceHint', () => {
  const [book, movie] = goalProgress(goals, rounds, 2026);
  it('연말까지 남은 기간에 필요한 양', () => {
    // 2026-03-01 ~ 12-31 = 306일 → 10개월(내림), 27권 → 한 달에 2.7권
    expect(paceHint(book!, '2026-03-01', 2026)).toBe('남은 10개월 동안 한 달에 2.7권씩');
    // 11-10 ~ 12-31 = 52일 → 7주, 27/7 = 3.86 → 3.9 (7 × 3.9 ≥ 27)
    expect(paceHint(book!, '2026-11-10', 2026)).toBe('남은 7주 동안 한 주에 3.9권씩');
    // 한 달 이하는 날수와 남은 수 그대로
    expect(paceHint(book!, '2026-12-01', 2026)).toBe('남은 31일 동안 27권 더');
    expect(paceHint(book!, '2026-12-25', 2026)).toBe('남은 7일 동안 27권 더');
  });
  it('이뤘으면 축하, 다른 해·목표 없음이면 null', () => {
    expect(paceHint(movie!, '2026-03-01', 2026)).toBe('목표를 이뤘어요');
    expect(paceHint(book!, '2027-01-02', 2026)).toBeNull();
    const [none] = goalProgress([], rounds, 2026);
    expect(paceHint(none!, '2026-03-01', 2026)).toBeNull();
  });
});

describe('parseGoalTarget', () => {
  it('1~999 숫자, 비우면 null', () => {
    expect(parseGoalTarget(' 30 ')).toEqual({ ok: true, value: 30 });
    expect(parseGoalTarget('')).toEqual({ ok: true, value: null });
    expect(parseGoalTarget('0').ok).toBe(false);
    expect(parseGoalTarget('1000').ok).toBe(false);
    expect(parseGoalTarget('3.5').ok).toBe(false);
    expect(parseGoalTarget('열')).toEqual({ ok: false, error: '숫자만 넣어 주세요.' });
  });
});

describe('이번 달 목표', () => {
  const g = (id: string, month: number | null, type: 'book' | 'movie', target: number): Goal => ({
    id,
    year: 2026,
    month,
    type,
    target,
  });
  // 11월까지 책 40권 완료 (1~11월에 고르게) + 12월에 2권 · 지난해 · 날짜 없음은 빼고
  const doneBooks: DoneRound[] = [
    ...Array.from({ length: 40 }, (_, i) => ({
      type: 'book' as const,
      finishedDate: `2026-${String((i % 11) + 1).padStart(2, '0')}-10`,
    })),
    { type: 'book', finishedDate: '2026-12-01' },
    { type: 'book', finishedDate: '2026-12-31' },
    { type: 'book', finishedDate: '2025-12-20' },
    { type: 'book', finishedDate: null },
    { type: 'movie', finishedDate: '2026-12-03' },
  ];

  it('monthGoalProgress — 그달 완료 회차 / 그달 목표, 올해 목표는 섞지 않음', () => {
    const goals = [g('y', null, 'book', 50), g('m', 12, 'book', 4)];
    const [book, movie] = monthGoalProgress(goals, doneBooks, 2026, 12);
    expect(book).toEqual({
      type: 'book',
      target: 4,
      done: 2,
      ratio: 0.5,
      remaining: 2,
      achieved: false,
    });
    expect(movie).toMatchObject({ type: 'movie', target: null, done: 1, ratio: 0 });
  });

  it('goalProgress 는 달 목표를 올해 목표로 보지 않음', () => {
    const [book] = goalProgress([g('m', 12, 'book', 4)], doneBooks, 2026);
    expect(book.target).toBeNull();
  });

  it('예상 연간 = 지난달까지 완료 + 이번 달 목표 (12월) — 50 대비 45', () => {
    const input = { goals: [], rounds: doneBooks, type: 'book' as const, year: 2026, month: 12 };
    expect(projectedYearTotal({ ...input, thisMonthTarget: 5 })).toBe(45);
    expect(yearGoalMismatch({ ...input, yearTarget: 50, thisMonthTarget: 5 })).toEqual({
      type: 'book',
      yearTarget: 50,
      projected: 45,
      diff: -5,
    });
    expect(yearGoalMismatch({ ...input, yearTarget: 45, thisMonthTarget: 5 })).toBeNull();
  });

  it('정하지 않은 다음 달은 이번 달 목표와 같다고 봄, 정한 달은 그 목표', () => {
    // 10월: 9월까지 완료 + 10월 3 + 11월(정함) 6 + 12월(없음 → 3)
    const before = doneBooks.filter(
      (r) =>
        r.type === 'book' &&
        r.finishedDate &&
        r.finishedDate >= '2026-01-01' &&
        r.finishedDate < '2026-10-01',
    ).length;
    expect(
      projectedYearTotal({
        goals: [g('nov', 11, 'book', 6), g('dec-movie', 12, 'movie', 9)],
        rounds: doneBooks,
        type: 'book',
        year: 2026,
        month: 10,
        thisMonthTarget: 3,
      }),
    ).toBe(before + 3 + 6 + 3);
  });

  it('올해 목표나 이번 달 목표가 없으면 비교하지 않음', () => {
    const input = { goals: [], rounds: doneBooks, type: 'book' as const, year: 2026, month: 12 };
    expect(yearGoalMismatch({ ...input, yearTarget: null, thisMonthTarget: 5 })).toBeNull();
    expect(yearGoalMismatch({ ...input, yearTarget: 50, thisMonthTarget: null })).toBeNull();
  });

  it('mismatchLabel', () => {
    expect(mismatchLabel({ type: 'book', yearTarget: 50, projected: 45, diff: -5 })).toBe(
      '45권 — 올해 목표 50권보다 5권 적어요',
    );
    expect(mismatchLabel({ type: 'movie', yearTarget: 10, projected: 12, diff: 2 })).toBe(
      '12편 — 올해 목표 10편보다 2편 많아요',
    );
  });
});
