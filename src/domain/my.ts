/**
 * 17 MY — 프로필 아래 누적 수. 리스트(작품별 묶음)에서 계산해 따로 조회하지 않음.
 */
import type { IsoDate, WorkType } from './types';

export type MySummary = {
  movies: number;
  books: number;
  reviews: number;
  quotes: number;
  /** 첫 회차를 만든 날 — 기록이 없으면 null */
  since: IsoDate | null;
};

type Item = {
  type: WorkType;
  reviewCount: number;
  quoteCount: number;
  /** ISO 시각 (timestamptz) */
  firstRecordedAt: string;
};

/** 작품 수(회차 아님) · 리뷰 · 문장 카드 수 · 기록 시작일 */
export function summarizeMy(
  items: readonly Item[],
  toLocalDate: (iso: string) => IsoDate,
): MySummary {
  let first: string | null = null;
  const s: MySummary = { movies: 0, books: 0, reviews: 0, quotes: 0, since: null };
  for (const it of items) {
    if (it.type === 'movie') s.movies += 1;
    else s.books += 1;
    s.reviews += it.reviewCount;
    s.quotes += it.quoteCount;
    if (it.firstRecordedAt && (first === null || it.firstRecordedAt < first)) {
      first = it.firstRecordedAt;
    }
  }
  s.since = first ? toLocalDate(first) : null;
  return s;
}

/** "2026년 12월부터 기록 중" */
export function sinceLabel(since: IsoDate | null): string {
  if (!since) return '아직 기록이 없어요';
  return `${since.slice(0, 4)}년 ${Number(since.slice(5, 7))}월부터 기록 중`;
}

/** 닉네임 — 앞뒤 공백 제거, 1~20자. 비우면 null(닉네임 없음) */
export const NICKNAME_MAX = 20;

export function normalizeNickname(
  input: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const v = input.trim();
  if (!v) return { ok: true, value: null };
  if ([...v].length > NICKNAME_MAX) {
    return { ok: false, error: `닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요.` };
  }
  return { ok: true, value: v };
}
