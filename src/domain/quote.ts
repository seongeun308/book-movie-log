/**
 * 문장 카드 규칙 — PLANNING §4.9 / SCREENS 04, 04-2, 13, 20
 * 책: 페이지 / 영화: 장면 시간(선택) · 인물(선택)
 */
import type { WorkType } from './types';

/** 카드 스타일 — DB `style` jsonb 의 `{ theme }` */
export const QUOTE_THEMES = ['paper', 'ivory', 'sage', 'slate', 'night'] as const;
export type QuoteTheme = (typeof QUOTE_THEMES)[number];
export const DEFAULT_QUOTE_THEME: QuoteTheme = 'paper';

export const QUOTE_THEME_LABEL: Record<QuoteTheme, string> = {
  paper: '종이',
  ivory: '아이보리',
  sage: '세이지',
  slate: '슬레이트',
  night: '밤',
};

export function quoteTheme(style: unknown): QuoteTheme {
  const t = (style as { theme?: unknown } | null)?.theme;
  return QUOTE_THEMES.includes(t as QuoteTheme) ? (t as QuoteTheme) : DEFAULT_QUOTE_THEME;
}

// ───────────────────────── 장면 시간 ─────────────────────────

/**
 * "1:23:45" · "83:10" · "5" (분) → 초. 형식이 틀리면 null.
 * 분·초 자리는 0~59 (시:분:초일 때), 분:초는 분이 60 이상이어도 허용(긴 영화를 분:초로 적는 경우).
 */
export function parseTimecode(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  const parts = s.split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.length === 1) return n[0]! * 60;
  if (n.length === 2) {
    const [m, sec] = n as [number, number];
    return sec < 60 ? m * 60 + sec : null;
  }
  const [h, m, sec] = n as [number, number, number];
  return m < 60 && sec < 60 ? h * 3600 + m * 60 + sec : null;
}

/** 초 → "1:23:45" / "23:45" */
export function formatTimecode(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (x: number) => String(x).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 저장 전에 장면 시간 모양을 맞춤 ("83:10" → "1:23:10"). 빈 값은 null, 틀린 값은 undefined */
export function normalizeTimecode(input: string): string | null | undefined {
  if (!input.trim()) return null;
  const sec = parseTimecode(input);
  return sec === null ? undefined : formatTimecode(sec);
}

/** 페이지 입력 → 숫자. 빈 값 null, 틀린 값 undefined */
export function parsePage(input: string): number | null | undefined {
  const s = input.trim();
  if (!s) return null;
  if (!/^\d{1,5}$/.test(s)) return undefined;
  const n = Number(s);
  return n >= 1 ? n : undefined;
}

// ───────────────────────── 입력 검사 ─────────────────────────

export type QuoteDraft = {
  text: string;
  page: string;
  timecode: string;
  character: string;
  memo: string;
  theme: QuoteTheme;
};

export const EMPTY_QUOTE_DRAFT: QuoteDraft = {
  text: '',
  page: '',
  timecode: '',
  character: '',
  memo: '',
  theme: DEFAULT_QUOTE_THEME,
};

export type QuoteFields = {
  text: string;
  page: number | null;
  timecode: string | null;
  character: string | null;
  memo: string | null;
  theme: QuoteTheme;
};

/** 화면 입력 → 저장 값. 틀린 칸이 있으면 error */
export function validateQuote(
  type: WorkType,
  draft: QuoteDraft,
): { ok: true; value: QuoteFields } | { ok: false; error: string } {
  const text = draft.text.trim();
  if (!text)
    return { ok: false, error: type === 'movie' ? '대사를 적어 주세요.' : '문장을 적어 주세요.' };
  let page: number | null = null;
  let timecode: string | null = null;
  let character: string | null = null;
  if (type === 'book') {
    const p = parsePage(draft.page);
    if (p === undefined) return { ok: false, error: '페이지는 1 이상의 숫자로 적어 주세요.' };
    page = p;
  } else {
    const t = normalizeTimecode(draft.timecode);
    if (t === undefined)
      return { ok: false, error: '장면 시간은 1:23:45 나 83:10 처럼 적어 주세요.' };
    timecode = t;
    character = draft.character.trim() || null;
  }
  return {
    ok: true,
    value: { text, page, timecode, character, memo: draft.memo.trim() || null, theme: draft.theme },
  };
}

// ───────────────────────── 목록 · 정렬 ─────────────────────────

export type QuoteItem = {
  id: string;
  workId: string;
  recordId: string | null;
  /** 작성 회차 번호 (회차가 지워졌으면 null) */
  round: number | null;
  text: string;
  page: number | null;
  timecode: string | null;
  character: string | null;
  memo: string | null;
  theme: QuoteTheme;
  createdAt: string;
};

/** 카드 아래 위치 표시: "p. 123" / "1:23:45 · 파묘 화림" */
export function quoteLocation(
  type: WorkType,
  q: Pick<QuoteItem, 'page' | 'timecode' | 'character'>,
): string | null {
  if (type === 'book') return q.page !== null ? `p. ${q.page}` : null;
  return [q.timecode, q.character].filter(Boolean).join(' · ') || null;
}

export type QuoteSort = 'latest' | 'oldest' | 'position' | 'round';

export function quoteSortLabel(type: WorkType, sort: QuoteSort): string {
  if (sort === 'position') return type === 'movie' ? '장면 순' : '페이지 순';
  return { latest: '최신 등록순', oldest: '오래된 순', round: '회차 순' }[sort];
}

const byCreatedDesc = (a: { createdAt: string }, b: { createdAt: string }) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

function position(q: Pick<QuoteItem, 'page' | 'timecode'>): number | null {
  if (q.page !== null) return q.page;
  return q.timecode ? parseTimecode(q.timecode) : null;
}

/** 정렬 — 위치·회차가 없는 카드는 뒤로. 같으면 최신 등록순 */
export function sortQuotes<T extends Pick<QuoteItem, 'createdAt' | 'page' | 'timecode' | 'round'>>(
  items: readonly T[],
  sort: QuoteSort,
): T[] {
  const list = [...items];
  const nullsLast = (a: number | null, b: number | null, x: T, y: T) => {
    if (a === null || b === null) {
      if (a === b) return byCreatedDesc(x, y);
      return a === null ? 1 : -1;
    }
    return a !== b ? a - b : byCreatedDesc(y, x);
  };
  switch (sort) {
    case 'latest':
      return list.sort(byCreatedDesc);
    case 'oldest':
      return list.sort((a, b) => byCreatedDesc(b, a));
    case 'position':
      return list.sort((a, b) => nullsLast(position(a), position(b), a, b));
    case 'round':
      return list.sort((a, b) => nullsLast(a.round, b.round, a, b));
  }
}

/** 상세: 선택한 회차 카드만 최신 등록순 */
export function quotesForRound<T extends QuoteItem>(items: readonly T[], recordId: string): T[] {
  return sortQuotes(
    items.filter((q) => q.recordId === recordId),
    'latest',
  );
}

/** 20 작품별 묶음 — 묶음 순서는 각 작품의 가장 최근 카드 기준 */
export function groupByWork<T extends Pick<QuoteItem, 'workId' | 'createdAt'>>(
  items: readonly T[],
): { workId: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const q of [...items].sort(byCreatedDesc)) {
    const g = groups.get(q.workId);
    if (g) g.push(q);
    else groups.set(q.workId, [q]);
  }
  return [...groups.entries()].map(([workId, list]) => ({ workId, items: list }));
}

/** 섞기 — random 은 테스트에서 고정값을 넣을 수 있게 */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ───────────────────────── 웹 W15 엇갈림 그리드 ─────────────────────────

/**
 * 카드 높이 어림값(줄 수 단위) — 열에 나눌 때만 씀. 문장·메모가 길수록 큼.
 * 한 줄 글자 수는 3열 카드(약 300px, 16px 명조) 기준 18자, 메모는 26자.
 */
export function quoteCardWeight(q: Pick<QuoteItem, 'text' | 'memo'>): number {
  const lines = (s: string, perLine: number) =>
    s
      .split('\n')
      .reduce((n, line) => n + Math.max(1, Math.ceil(Array.from(line).length / perLine)), 0);
  return 3 + lines(q.text, 18) + (q.memo ? 1 + lines(q.memo, 26) : 0);
}

/**
 * 높이가 다른 카드를 열에 엇갈려 쌓기 — 순서대로 지금 가장 낮은 열에 넣음(같으면 왼쪽).
 * 위 줄부터 대략 순서대로 읽히고, 열 높이가 고르게 맞춰짐.
 */
export function masonryColumns<T>(
  items: readonly T[],
  columns: number,
  weightOf: (item: T) => number,
): T[][] {
  const n = Math.max(1, Math.floor(columns));
  const cols: T[][] = Array.from({ length: n }, () => []);
  const heights = new Array<number>(n).fill(0);
  for (const item of items) {
    let target = 0;
    for (let i = 1; i < n; i++) if (heights[i]! < heights[target]!) target = i;
    cols[target]!.push(item);
    heights[target]! += weightOf(item);
  }
  return cols;
}
