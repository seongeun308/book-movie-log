/**
 * 12 도서 서재 · 쌓아보기 · W5 (PLANNING §4.7, SCREENS 12 · W5).
 * 작품당 책 한 권, 크기·색은 책장 책등 규칙(shelf.ts) 그대로 — 최신 회차 판본 기준(§2.3).
 *
 * - 눕힌 책: 가로 길이 = 책 높이(판형), 층 두께 = 책 두께(쪽수), 색 = 같은 책등 색
 * - 더미: 위에서부터 정렬 순서로 쌓음(첫 책이 맨 위). 최대 15권, 화면 높이에 맞춰 더 적게
 * - 살짝 어긋나게: 작품 id 로 정한 어긋남 — 같은 책은 언제나 같은 자리(랜덤 아님)
 * - '연도별 더미': 완독 연도마다 나눔(완독이 아니면 "읽는 중 · 예정" 한 묶음),
 *   같은 연도가 여러 더미면 "2026 (1/2)"
 * - 정렬: 읽은 날순(기본) · 제목순 · 작가순 · 출판순 · 출판사순
 */
import { sortShelf, toShelfBook, type ShelfBook, type ShelfItem, type SpineScale } from './shelf';
import type { WorkListItem } from './workList';

// ───────────────────────── 정렬 ─────────────────────────

export type StackSort = 'date' | 'title' | 'author' | 'published' | 'publisher';

export const STACK_SORTS: readonly StackSort[] = [
  'date',
  'title',
  'author',
  'published',
  'publisher',
];

export const STACK_SORT_LABEL: Record<StackSort, string> = {
  date: '읽은 날순',
  title: '제목순',
  author: '작가순',
  published: '출판순',
  publisher: '출판사순',
};

// ───────────────────────── 눕힌 책 ─────────────────────────

export type StackItem = ShelfItem &
  Pick<WorkListItem, 'title' | 'creators' | 'publisher' | 'releaseDate' | 'statusDate'>;

export type StackBook<T extends StackItem = WorkListItem> = ShelfBook<T> & {
  /** 가로 길이 (px) = 책 높이 */
  length: number;
  /** 층 두께 (px) = 책 두께 */
  layer: number;
  /** 더미 가운데에서 어긋난 정도 (px, 음수면 왼쪽) */
  offset: number;
};

/** 문자열 → 32비트 해시 (FNV-1a) — 같은 id 는 언제나 같은 값 */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 어긋남 — -max ~ +max 사이 정수, id 로 정해짐 */
export function stackOffset(id: string, max: number): number {
  const m = Math.max(0, Math.floor(max));
  if (!m) return 0;
  return (hashId(id) % (m * 2 + 1)) - m;
}

/** 책등 크기를 눕혀 씀 — 책장의 두께(width)가 층 두께, 높이(height)가 가로 길이 */
export function toStackBook<T extends StackItem>(
  item: T,
  scale: SpineScale,
  maxOffset: number,
): StackBook<T> {
  const b = toShelfBook(item, scale);
  return { ...b, length: b.height, layer: b.width, offset: stackOffset(item.workId, maxOffset) };
}

// ───────────────────────── 더미 ─────────────────────────

/** 더미당 최대 권수 (SCREENS 12) */
export const MAX_PER_PILE = 15;

export type PileLimit = {
  /** 최대 권수 — 기본 15 */
  maxBooks?: number;
  /** 더미 높이 한도 (px) — 화면 높이에 맞춰. 첫 권은 넘어도 놓음 */
  maxHeight?: number;
  /** 층 사이 간격 */
  gap?: number;
};

/** 화면에 들어갈 높이로 줄인 권수 — 평균 층 두께로 어림, 1~15 */
export function pileCapacity(availableHeight: number, avgLayer: number, gap = 0): number {
  if (!(avgLayer > 0)) return MAX_PER_PILE;
  const n = Math.floor((availableHeight + gap) / (avgLayer + gap));
  return Math.min(MAX_PER_PILE, Math.max(1, n));
}

/** 앞에서부터 한 더미씩 — 권수나 높이가 차면 새 더미 */
export function splitPiles<B extends { layer: number }>(
  books: readonly B[],
  { maxBooks = MAX_PER_PILE, maxHeight = Infinity, gap = 0 }: PileLimit = {},
): B[][] {
  const max = Math.max(1, Math.floor(maxBooks));
  const piles: B[][] = [];
  let cur: B[] = [];
  let height = 0;
  for (const b of books) {
    const add = (cur.length ? gap : 0) + b.layer;
    if (cur.length && (cur.length >= max || height + add > maxHeight)) {
      piles.push(cur);
      cur = [];
      height = 0;
    }
    height += (cur.length ? gap : 0) + b.layer;
    cur.push(b);
  }
  if (cur.length) piles.push(cur);
  return piles;
}

export type Pile<B> = {
  key: string;
  /** 위에서 아래 순서 (첫 책이 맨 위) */
  books: B[];
  /** 연도별일 때 "2026" · "2026 (1/2)" · "읽는 중 · 예정" · "날짜 없음", 아니면 null */
  label: string | null;
  /** 연도 묶음 키 — 'YYYY' · 'reading' · 'none' · 'all' */
  group: string;
  /** 더미 아래 문구 — "2026 · 12권" · "2026 (1/2) · 15권", 연도별이 아니면 "12권" */
  caption: string;
  /** 쌓인 높이 (px, 층 간격 포함) */
  height: number;
  /** 가장 긴 책 + 어긋남 양쪽 (px) */
  width: number;
};

type YearGroup<T> = { key: string; label: string; items: T[] };

const READING_KEY = 'reading';

/**
 * 완독 연도 묶음 — 완독은 상태 날짜(완료일)의 연도, 완독이 아니면 "읽는 중 · 예정".
 * 순서: 최근 연도 → … → 읽는 중 · 예정 → 날짜 없음 — 완독 탑이 먼저. 묶음 안은 이미 정렬된 순서 그대로.
 */
export function yearGroups<T extends Pick<WorkListItem, 'status' | 'statusDate'>>(
  items: readonly T[],
): YearGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const key =
      it.status !== 'done' ? READING_KEY : it.statusDate ? it.statusDate.slice(0, 4) : 'none';
    const list = map.get(key);
    if (list) list.push(it);
    else map.set(key, [it]);
  }
  const rank = (k: string) => (k === READING_KEY ? 1 : k === 'none' ? 2 : 0);
  return [...map.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || (a < b ? 1 : a > b ? -1 : 0))
    .map(([key, list]) => ({
      key,
      label: key === READING_KEY ? '읽는 중 · 예정' : key === 'none' ? '날짜 없음' : key,
      items: list,
    }));
}

const pileHeight = (books: readonly { layer: number }[], gap: number) =>
  books.reduce((s, b, i) => s + b.layer + (i ? gap : 0), 0);

const pileWidth = (books: readonly { length: number }[], maxOffset: number) =>
  books.reduce((w, b) => Math.max(w, b.length), 0) + Math.max(0, Math.floor(maxOffset)) * 2;

export type StackOptions = PileLimit & {
  sort: StackSort;
  byYear: boolean;
  scale: SpineScale;
  /** 어긋남 최대 (px) */
  maxOffset: number;
};

/** 목록 → 더미들. 같은 연도가 여러 더미면 "(1/2)" */
export function stackPiles<T extends StackItem & Pick<WorkListItem, 'status'>>(
  items: readonly T[],
  { sort, byYear, scale, maxOffset, ...limit }: StackOptions,
): Pile<StackBook<T>>[] {
  const sorted = sortShelf(items, sort);
  const groups: YearGroup<T>[] = byYear
    ? yearGroups(sorted)
    : sorted.length
      ? [{ key: 'all', label: '', items: sorted }]
      : [];
  const gap = limit.gap ?? 0;
  const out: Pile<StackBook<T>>[] = [];
  for (const g of groups) {
    const books = g.items.map((it) => toStackBook(it, scale, maxOffset));
    const piles = splitPiles(books, limit);
    piles.forEach((p, i) => {
      const label = byYear
        ? piles.length > 1
          ? `${g.label} (${i + 1}/${piles.length})`
          : g.label
        : null;
      const count = `${p.length.toLocaleString()}권`;
      out.push({
        key: `${g.key}:${i}`,
        books: p,
        label,
        group: g.key,
        caption: label ? `${label} · ${count}` : count,
        height: pileHeight(p, gap),
        width: pileWidth(p, maxOffset),
      });
    });
  }
  return out;
}

/** 상단 요약 — "더미 3개 · 34권" */
export function stackSummary(piles: readonly { books: readonly unknown[] }[]): string {
  const books = piles.reduce((n, p) => n + p.books.length, 0);
  return `더미 ${piles.length.toLocaleString()}개 · ${books.toLocaleString()}권`;
}

/** 눕힌 제목 글자 크기 — 층 두께에 맞춰 (얇은 책은 작게) */
export function layerFontSize(layer: number, min = 9, max = 14): number {
  return Math.max(min, Math.min(max, Math.floor(layer * 0.55)));
}

/**
 * W5 — 넓은 화면에서 더미를 줄바꿈해 늘어놓음: 앞에서부터 폭이 찰 때까지 한 줄에.
 * 한 줄에 하나도 안 들어가는 넓은 더미는 혼자 한 줄.
 */
export function pileRows<P extends { width: number }>(
  piles: readonly P[],
  width: number,
  gap: number,
): P[][] {
  const rows: P[][] = [];
  let cur: P[] = [];
  let used = 0;
  for (const p of piles) {
    const add = (cur.length ? gap : 0) + p.width;
    if (cur.length && used + add > width) {
      rows.push(cur);
      cur = [];
      used = 0;
    }
    used += (cur.length ? gap : 0) + p.width;
    cur.push(p);
  }
  if (cur.length) rows.push(cur);
  return rows;
}
