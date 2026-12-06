/**
 * 웹 W1 홈 — 인사 문구 · 최근 완료 표지 한 줄.
 */
import type { IsoDate, RecordStatus } from './types';

/** "이번 달 영화 7편, 책 5권" (회차 기준, 02 이번 달 기록과 같은 수) */
export function monthGreeting(counts: { movie: number; book: number }): string {
  return `이번 달 영화 ${counts.movie}편, 책 ${counts.book}권`;
}

/** 최근에 완료한 작품 — 최신 회차가 완료이고 날짜가 있는 것, 완료일 최신순 (같으면 원래 순서) */
export function recentDone<T extends { status: RecordStatus; statusDate: IsoDate | null }>(
  items: readonly T[],
  limit: number,
): T[] {
  return items
    .filter((it) => it.status === 'done' && it.statusDate)
    .map((it, i) => ({ it, i }))
    .sort(
      (a, b) =>
        (a.it.statusDate! < b.it.statusDate! ? 1 : a.it.statusDate! > b.it.statusDate! ? -1 : 0) ||
        a.i - b.i,
    )
    .slice(0, limit)
    .map((x) => x.it);
}
