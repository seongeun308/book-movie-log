/**
 * 평점 규칙 — PLANNING §12 #8 / SCREENS "평점 규칙 (공통)"
 * 0.5 단위 5점 만점, 회차마다 하나. 작품 대표 평점 = 최신 회차 평점.
 */
import { latestRound } from './status';
import type { RecordState } from './types';

export const RATING_MIN = 0.5;
export const RATING_MAX = 5;
export const RATING_STEP = 0.5;

export function isValidRating(value: number): boolean {
  return (
    Number.isFinite(value) &&
    value >= RATING_MIN &&
    value <= RATING_MAX &&
    Number.isInteger(value * 2)
  );
}

/** 임의의 수를 0.5 단위로 맞추고 0.5~5.0 범위로 자름 */
export function clampRating(value: number): number {
  const rounded = Math.round(value * 2) / 2;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, rounded));
}

/**
 * 별 위 터치 위치 → 평점. 별 하나의 왼쪽 절반 = 0.5점.
 * x: 별 줄 왼쪽 끝 기준 위치, width: 별 줄 전체 너비.
 */
export function ratingFromPosition(x: number, width: number, stars = 5): number {
  if (width <= 0) return RATING_MIN;
  const ratio = Math.min(1, Math.max(0, x / width));
  // 반 칸 단위 올림: 별 하나의 왼쪽 절반 어디를 눌러도 0.5
  const halves = Math.ceil(ratio * stars * 2);
  return clampRating(halves / 2);
}

/** 별 하나하나의 채움: 1 = 가득, 0.5 = 반, 0 = 빈 별 */
export function starFills(rating: number | null, stars = 5): (0 | 0.5 | 1)[] {
  const r = rating ?? 0;
  return Array.from({ length: stars }, (_, i) => {
    const remain = r - i;
    return remain >= 1 ? 1 : remain >= 0.5 ? 0.5 : 0;
  });
}

type RatedRound = Pick<RecordState, 'round' | 'rating' | 'deletedAt'>;

/** 작품 대표 평점 = 최신 회차 평점 (서재·리스트·검색·평점순 정렬·통계) */
export function representativeRating(records: readonly RatedRound[]): number | null {
  return latestRound(records)?.rating ?? null;
}

/** 작품 상세 보조 표시 "전체 평균 ★ 4.0 · 3회" — 평점 있는 회차만 평균, 소수 첫째 자리 */
export function averageRating(records: readonly RatedRound[]): {
  average: number | null;
  rounds: number;
} {
  const alive = records.filter((r) => !r.deletedAt);
  const rated = alive.map((r) => r.rating).filter((r): r is number => r !== null);
  const average = rated.length
    ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10
    : null;
  return { average, rounds: alive.length };
}

export function formatRating(value: number): string {
  return value.toFixed(1);
}
