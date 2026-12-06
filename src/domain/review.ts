/**
 * 리뷰 규칙 — PLANNING §4.8 / SCREENS 04, 04-1, 06, 19
 * 평점은 회차(record)에 하나, 리뷰는 글만 여러 개 (평점 규칙 공통)
 */
import type { RecordStatus, WorkType } from './types';

export const ONE_LINER_MAX = 100;

export type ReviewDraft = {
  rating: number | null;
  oneLiner: string;
  body: string;
  hasSpoiler: boolean;
};

export const EMPTY_DRAFT: ReviewDraft = { rating: null, oneLiner: '', body: '', hasSpoiler: false };

/** 글자 수 — 이모지 같은 서로게이트 쌍도 한 글자 (DB char_length 와 같음) */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** 저장할 수 있는지 — 한 줄 기록이나 감상평 중 하나는 있어야 하고, 한 줄은 100자 이하 */
export function reviewDraftError(draft: ReviewDraft): string | null {
  if (!draft.oneLiner.trim() && !draft.body.trim()) return '한 줄 기록이나 감상평을 적어 주세요.';
  if (charCount(draft.oneLiner.trim()) > ONE_LINER_MAX)
    return `한 줄 기록은 ${ONE_LINER_MAX}자까지 쓸 수 있어요.`;
  return null;
}

export function sameDraft(a: ReviewDraft, b: ReviewDraft): boolean {
  return (
    a.rating === b.rating &&
    a.oneLiner === b.oneLiner &&
    a.body === b.body &&
    a.hasSpoiler === b.hasSpoiler
  );
}

/** 저장용으로 앞뒤 공백 정리, 빈 문자열은 null */
export function normalizeDraft(draft: ReviewDraft): {
  oneLiner: string | null;
  body: string | null;
  hasSpoiler: boolean;
} {
  const oneLiner = draft.oneLiner.trim();
  const body = draft.body.trim();
  return { oneLiner: oneLiner || null, body: body || null, hasSpoiler: draft.hasSpoiler };
}

// ───────────────────────── 감상평 서식 (줄바꿈 · 굵게) ─────────────────────────

export type BodySegment = { text: string; bold: boolean };

/**
 * `**굵게**` 표시만 해석. 짝이 안 맞는 `**` 는 글자 그대로 둠.
 * 줄바꿈은 글자 안에 그대로 남아 Text 가 처리.
 */
export function parseBold(text: string): BodySegment[] {
  const out: BodySegment[] = [];
  const re = /\*\*([\s\S]+?)\*\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1]!, bold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out;
}

/** 서식 기호를 뺀 글 — 미리보기 한 줄·검색용 */
export function plainBody(text: string): string {
  return parseBold(text)
    .map((s) => s.text)
    .join('');
}

/**
 * 선택 영역을 `**` 로 감싸거나(굵게), 이미 감싸져 있으면 풂.
 * 선택이 비어 있으면 커서 자리에 `****` 를 넣고 커서를 가운데로.
 */
export function toggleBold(
  text: string,
  start: number,
  end: number,
): { text: string; start: number; end: number } {
  const [s, e] = start <= end ? [start, end] : [end, start];
  const before = text.slice(0, s);
  const selected = text.slice(s, e);
  const after = text.slice(e);
  if (before.endsWith('**') && after.startsWith('**') && selected.length > 0) {
    return {
      text: before.slice(0, -2) + selected + after.slice(2),
      start: s - 2,
      end: e - 2,
    };
  }
  if (selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4) {
    const inner = selected.slice(2, -2);
    return { text: before + inner + after, start: s, end: s + inner.length };
  }
  return { text: `${before}**${selected}**${after}`, start: s + 2, end: e + 2 };
}

// ───────────────────────── 목록 · 정렬 · 필터 ─────────────────────────

/** 화면에 쓰는 리뷰 한 개 (회차 평점을 함께 들고 다님) */
export type ReviewItem = {
  id: string;
  recordId: string;
  workId: string;
  round: number;
  /** 회차 평점 */
  rating: number | null;
  oneLiner: string | null;
  body: string | null;
  hasSpoiler: boolean;
  /** 회차가 완료가 아니게 되어 숨겨진 리뷰 (§2.1) */
  hidden: boolean;
  createdAt: string;
};

/** 보여 줄 리뷰 — 숨김(완료에서 벗어난 회차)은 빼고 */
export function visibleReviews<T extends Pick<ReviewItem, 'hidden'>>(items: readonly T[]): T[] {
  return items.filter((r) => !r.hidden);
}

/** 상세: 선택한 회차 리뷰만 최신 등록순 */
export function reviewsForRound<T extends ReviewItem>(items: readonly T[], recordId: string): T[] {
  return sortReviews(
    items.filter((r) => r.recordId === recordId && !r.hidden),
    'latest',
  );
}

export type ReviewSort = 'latest' | 'oldest' | 'ratingHigh' | 'ratingLow' | 'round';

export const REVIEW_SORT_LABEL: Record<ReviewSort, string> = {
  latest: '최신 등록순',
  oldest: '오래된 순',
  ratingHigh: '평점 높은 순',
  ratingLow: '평점 낮은 순',
  round: '회차 순',
};

const byCreatedDesc = (a: { createdAt: string }, b: { createdAt: string }) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

/** 정렬 — 평점 없는 리뷰는 평점순에서 항상 뒤로. 같으면 최신 등록순 */
export function sortReviews<T extends Pick<ReviewItem, 'createdAt' | 'rating' | 'round'>>(
  items: readonly T[],
  sort: ReviewSort,
): T[] {
  const list = [...items];
  switch (sort) {
    case 'latest':
      return list.sort(byCreatedDesc);
    case 'oldest':
      return list.sort((a, b) => byCreatedDesc(b, a));
    case 'ratingHigh':
    case 'ratingLow': {
      const dir = sort === 'ratingHigh' ? -1 : 1;
      return list.sort((a, b) => {
        if (a.rating === null || b.rating === null) {
          if (a.rating === b.rating) return byCreatedDesc(a, b);
          return a.rating === null ? 1 : -1;
        }
        return a.rating !== b.rating ? dir * (a.rating - b.rating) : byCreatedDesc(a, b);
      });
    }
    case 'round':
      return list.sort((a, b) => (a.round !== b.round ? a.round - b.round : byCreatedDesc(b, a)));
  }
}

/** 회차 버튼("전체 회차 ▾") 메뉴 — 회차마다 개수 */
export function roundCounts(
  items: readonly { round: number }[],
): { round: number; count: number }[] {
  const map = new Map<number, number>();
  for (const it of items) map.set(it.round, (map.get(it.round) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([round, count]) => ({ round, count }));
}

/** 검색 — 공백·대소문자 무시 */
export function matchesQuery(
  fields: readonly (string | null | undefined)[],
  query: string,
): boolean {
  const q = normalizeForSearch(query);
  if (!q) return true;
  return fields.some((f) => f && normalizeForSearch(f).includes(q));
}

function normalizeForSearch(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(/\s+/g, '');
}

/** 상세 리뷰 영역 빈 문구 (04) */
export function reviewEmptyText(status: RecordStatus, hiddenCount: number): string {
  if (status !== 'done') {
    return hiddenCount > 0
      ? `완료 후 리뷰를 남길 수 있어요. 숨겨진 리뷰 ${hiddenCount}개는 다시 완료하면 돌아와요.`
      : '완료 후 리뷰를 남길 수 있어요.';
  }
  return '이 회차에 남긴 리뷰가 없어요.';
}

/** 06 상단 "N회차 평점" 아래 안내 — 회차 평점을 함께 씀 */
export function ratingNote(type: WorkType, round: number, hasOtherReviews: boolean): string {
  const what = type === 'movie' ? '관람' : '독서';
  return hasOtherReviews
    ? `${round}회차 ${what}의 평점이에요. 이 회차의 다른 리뷰에도 같이 보여요.`
    : `${round}회차 ${what}의 평점이에요.`;
}

// ───────────────────────── 웹 W14 월별 묶음 ─────────────────────────

/** 날짜순 정렬일 때만 월별로 묶음 (평점·회차 순은 한 줄로) */
export function groupsByMonth(sort: ReviewSort): boolean {
  return sort === 'latest' || sort === 'oldest';
}

/**
 * 이미 정렬된 목록을 이어지는 같은 달끼리 묶음 — 순서는 그대로.
 * monthOf: 항목 → "YYYY-MM" (작성 시각의 기기 시간대 달은 화면에서 계산)
 */
export function groupByMonth<T>(
  items: readonly T[],
  monthOf: (item: T) => string,
): { month: string; items: T[] }[] {
  const out: { month: string; items: T[] }[] = [];
  for (const item of items) {
    const month = monthOf(item);
    const last = out[out.length - 1];
    if (last && last.month === month) last.items.push(item);
    else out.push({ month, items: [item] });
  }
  return out;
}

/** "2026-12" → "2026년 12월" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `${y}년 ${Number(m)}월`;
}
