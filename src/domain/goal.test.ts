import { describe, expect, it } from 'vitest';

import { goalProgress, paceHint, parseGoalTarget, progressLabel, type Goal } from './goal';
import type { DoneRound } from './stats';

const goals: Goal[] = [
  { id: 'g1', year: 2026, type: 'book', target: 30 },
  { id: 'g2', year: 2026, type: 'movie', target: 4 },
  { id: 'g3', year: 2025, type: 'book', target: 10 },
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
