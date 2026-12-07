/**
 * 책 진행률 — PLANNING §4.1 "책 진행률(P1)" / SCREENS 02 · 04.
 * 읽는 중인 회차에 현재 페이지(records.current_page)를 적으면 판본 쪽수로 진행률을 계산.
 * DB 와 같게: records_current_page_check (0 ~ CURRENT_PAGE_MAX). 한쪽을 바꾸면 다른 쪽도.
 */
import type { RecordStatus, WorkType } from './types';

/** DB check 와 같은 상한 — 쪽수가 이보다 큰 책은 없다고 봄 */
export const CURRENT_PAGE_MAX = 99999;

export type ReadingProgress = {
  page: number;
  /** 판본 전체 쪽수 (모르면 null — 그때는 비율 없이 "N쪽까지") */
  total: number | null;
  /** 0 ~ 1. total 을 모르면 null */
  ratio: number | null;
  /** 0 ~ 100 정수 (내림 — 다 읽기 전엔 100% 로 보이지 않게) */
  percent: number | null;
};

/** 진행률을 적을 수 있는 회차 — 책 · 읽는 중 */
export function canTrackProgress(type: WorkType, status: RecordStatus): boolean {
  return type === 'book' && status === 'in_progress';
}

export function readingProgress(
  currentPage: number | null | undefined,
  pageCount: number | null | undefined,
): ReadingProgress | null {
  if (currentPage == null || currentPage < 0) return null;
  const total = pageCount != null && pageCount > 0 ? pageCount : null;
  if (total === null) return { page: currentPage, total: null, ratio: null, percent: null };
  const ratio = Math.min(1, currentPage / total);
  return { page: currentPage, total, ratio, percent: Math.floor(ratio * 100) };
}

/** "123 / 320쪽 · 38%" · "123쪽까지" */
export function progressLabel(p: ReadingProgress): string {
  if (p.total === null) return `${p.page.toLocaleString('ko-KR')}쪽까지`;
  return `${p.page.toLocaleString('ko-KR')} / ${p.total.toLocaleString('ko-KR')}쪽 · ${p.percent}%`;
}

export type CurrentPageResult = { ok: true; value: number | null } | { ok: false; error: string };

/**
 * 현재 페이지 입력 → 저장할 값. 비우면 null(지우기).
 * 판본 쪽수를 알면 그보다 큰 값은 받지 않음 (다 읽었으면 상태를 '읽음'으로).
 */
export function parseCurrentPage(input: string, pageCount: number | null): CurrentPageResult {
  const s = input.trim().replace(/,/g, '');
  if (!s) return { ok: true, value: null };
  if (!/^\d+$/.test(s)) return { ok: false, error: '쪽 번호는 숫자로 적어 주세요.' };
  const n = Number(s);
  if (n > CURRENT_PAGE_MAX) return { ok: false, error: '쪽 번호가 너무 커요.' };
  if (pageCount != null && pageCount > 0 && n > pageCount) {
    return { ok: false, error: `이 판본은 ${pageCount.toLocaleString('ko-KR')}쪽까지예요.` };
  }
  return { ok: true, value: n };
}
