import { describe, expect, it } from 'vitest';

import {
  averageRating,
  clampRating,
  isValidRating,
  ratingFromPosition,
  representativeRating,
  starFills,
} from './rating';

describe('평점 값', () => {
  it('0.5 단위 0.5~5.0', () => {
    expect(isValidRating(0.5)).toBe(true);
    expect(isValidRating(4.5)).toBe(true);
    expect(isValidRating(5)).toBe(true);
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(4.3)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating(Number.NaN)).toBe(false);
  });

  it('clampRating', () => {
    expect(clampRating(4.3)).toBe(4.5);
    expect(clampRating(4.2)).toBe(4);
    expect(clampRating(0)).toBe(0.5);
    expect(clampRating(9)).toBe(5);
  });
});

describe('별 터치 (06: 왼쪽 절반 = 0.5점)', () => {
  const W = 200; // 별 하나 40
  it.each([
    [1, 0.5],
    [19, 0.5],
    [21, 1],
    [40, 1],
    [41, 1.5],
    [190, 5],
    [-10, 0.5],
    [999, 5],
  ])('x=%d → %d', (x, expected) => {
    expect(ratingFromPosition(x, W)).toBe(expected);
  });

  it('starFills', () => {
    expect(starFills(3.5)).toEqual([1, 1, 1, 0.5, 0]);
    expect(starFills(null)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('대표 평점·평균 (결정 #8)', () => {
  const rounds = [
    { round: 1, rating: 3, deletedAt: null },
    { round: 2, rating: 5, deletedAt: null },
    { round: 3, rating: null, deletedAt: null },
  ];

  it('대표 평점 = 최신 회차 평점 (없으면 null — 이전 회차로 대체하지 않음)', () => {
    expect(representativeRating(rounds)).toBeNull();
    expect(representativeRating(rounds.slice(0, 2))).toBe(5);
  });

  it('삭제된 최신 회차는 건너뜀', () => {
    expect(
      representativeRating([...rounds.slice(0, 2), { round: 3, rating: 1, deletedAt: 'x' }]),
    ).toBe(5);
  });

  it('전체 평균 · N회', () => {
    expect(averageRating(rounds)).toEqual({ average: 4, rounds: 3 });
    expect(
      averageRating([
        { round: 1, rating: 4.5, deletedAt: null },
        { round: 2, rating: 4, deletedAt: null },
        { round: 3, rating: 4, deletedAt: null },
      ]),
    ).toEqual({ average: 4.2, rounds: 3 });
    expect(averageRating([])).toEqual({ average: null, rounds: 0 });
  });
});
