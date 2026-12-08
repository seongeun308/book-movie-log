/**
 * 10 영화 서재 · 포스터 벽 · W4 (PLANNING §4.5, SCREENS 10 · W4).
 * 작품당 액자 하나(최신 회차 기준, §2.3), 두 번 이상이면 회차 배지, '볼 예정'은 반투명 + 스티커.
 *
 * - 열: iOS 3열(핀치로 2~4열), 웹은 폭에 따라 auto-fill(1120px 본문에서 6열)
 * - 묶음: 관람일순이면 연도 명패(최신 회차의 현재 상태 날짜, 없으면 "날짜 없음") — library.ts 재사용
 * - 정렬: 관람일순(기본) · 제목순 · 감독순 · 개봉순 · 평점순
 * - 무한 스크롤: 18편씩, 줄 단위로 끊음
 */
import { gridColumns } from './layout';
import { libraryGroups } from './library';
import { byTitle, compareDesc, compareText, countLabel } from './shelf';
import { roundBadge } from './stats';
import { isBigFrame, packWall, type WallSlot } from './wallLayout';
import type { WorkListItem } from './workList';

// ───────────────────────── 정렬 ─────────────────────────

export type WallSort = 'date' | 'title' | 'director' | 'release' | 'rating';

export const WALL_SORTS: readonly WallSort[] = ['date', 'title', 'director', 'release', 'rating'];

export const WALL_SORT_LABEL: Record<WallSort, string> = {
  date: '관람일순',
  title: '제목순',
  director: '감독순',
  release: '개봉순',
  rating: '평점순',
};

type Sortable = Pick<
  WorkListItem,
  'workId' | 'title' | 'creators' | 'releaseDate' | 'statusDate' | 'rating'
>;

/**
 * 포스터 벽 정렬 — 같으면 제목순, 값이 없는 작품은 맨 뒤.
 * 관람일·개봉·평점은 최근(높은) 먼저, 제목·감독은 가나다순.
 */
export function sortWall<T extends Sortable>(items: readonly T[], sort: WallSort): T[] {
  const cmp: (a: T, b: T) => number = {
    date: (a: T, b: T) => compareDesc(a.statusDate, b.statusDate),
    title: () => 0,
    director: (a: T, b: T) => compareText(a.creators[0], b.creators[0]),
    release: (a: T, b: T) => compareDesc(a.releaseDate, b.releaseDate),
    rating: (a: T, b: T) => compareDesc(a.rating, b.rating),
  }[sort];
  return [...items].sort((a, b) => cmp(a, b) || byTitle(a, b));
}

// ───────────────────────── 볼 예정 ─────────────────────────

/** '볼 예정'을 벽에 걸지 — 끄면 본 것·보는 중만 */
export function wallItems<T extends Pick<WorkListItem, 'status'>>(
  items: readonly T[],
  showPlanned: boolean,
): T[] {
  return showPlanned ? [...items] : items.filter((i) => i.status !== 'planned');
}

/** 액자 하나의 표시 — '볼 예정' 반투명 + 스티커, 두 번 이상 본 작품은 "N회차" 배지 */
export function posterLook(item: Pick<WorkListItem, 'status' | 'roundCount'>): {
  planned: boolean;
  badge: string | null;
} {
  return { planned: item.status === 'planned', badge: roundBadge(item.roundCount) };
}

// ───────────────────────── 열 · 액자 ─────────────────────────

/** iOS 10 — 기본 3열, 핀치로 2 ~ 4열 */
export const WALL_COLUMNS_MOBILE = 3;
export const WALL_ZOOM_STEPS: readonly number[] = [2, 3, 4];
/** 이만큼 벌리거나(1.2배) 오므리면(1/1.2) 한 단계 */
export const WALL_ZOOM_THRESHOLD = 1.2;

/**
 * 핀치 줌 — 벌리면(scale > 1) 열을 줄여 크게, 오므리면 열을 늘려 작게. 한 번에 한 단계.
 * 지금 열 수가 단계에 없으면 가장 가까운 단계에서 시작.
 */
export function zoomColumns(
  current: number,
  scale: number,
  steps: readonly number[] = WALL_ZOOM_STEPS,
): number {
  if (!steps.length) return current;
  let i = steps.indexOf(current);
  if (i < 0) {
    i = steps.reduce(
      (best, s, k) => (Math.abs(s - current) < Math.abs(steps[best] - current) ? k : best),
      0,
    );
  }
  if (scale >= WALL_ZOOM_THRESHOLD) i -= 1;
  else if (scale > 0 && scale <= 1 / WALL_ZOOM_THRESHOLD) i += 1;
  return steps[Math.min(steps.length - 1, Math.max(0, i))];
}

/** W4 — 액자 최소 폭 · 간격. 1120px 본문에서 6열 (SCREENS W4 "약 6열"), 좁은 창에서도 2열 이상 */
export const WALL_WEB = { minFrame: 150, gap: 28, minColumns: 2, maxColumns: 8 } as const;

type WallGrid = { minFrame: number; gap: number; minColumns: number; maxColumns: number };

/** 폭을 아직 모르면(0) 1열 */
export function wallColumns(
  width: number,
  { minFrame, gap, minColumns, maxColumns }: WallGrid = WALL_WEB,
): number {
  if (width <= 0) return 1;
  return Math.max(minColumns, gridColumns(width, minFrame, gap, maxColumns));
}

/** 한 칸 폭 — 열 사이 간격을 빼고 똑같이 나눔 */
export function cellWidth(width: number, columns: number, gap: number): number {
  const n = Math.max(1, Math.floor(columns));
  return Math.max(0, Math.floor((width - gap * (n - 1)) / n));
}

/** 포스터 비율 (세로/가로) — Cover 기본값과 같음, 2:3 포스터 */
export const POSTER_ASPECT = 1.48;

export type FrameSize = {
  /** 액자 바깥 폭 = 칸 폭 */
  width: number;
  /** 흰 액자 테두리 두께 */
  border: number;
  posterWidth: number;
  posterHeight: number;
  /** 액자 바깥 높이 */
  height: number;
};

/** 흰 액자 치수 — 테두리는 폭의 6%(최소 4px), 안에 2:3 포스터 */
export function frameSize(width: number, borderRatio = 0.06, minBorder = 4): FrameSize {
  const border = Math.max(minBorder, Math.round(width * borderRatio));
  const posterWidth = Math.max(0, width - border * 2);
  const posterHeight = Math.round(posterWidth * POSTER_ASPECT);
  return { width, border, posterWidth, posterHeight, height: posterHeight + border * 2 };
}

// ───────────────────────── 줄 · 무한 스크롤 ─────────────────────────

/**
 * 벽 한 행 — 연도 명패 또는 액자 띠(wallLayout.packWall). 띠는 보통 한 줄(units 1),
 * 큰 액자가 있으면 두 줄(units 2). items 는 띠 안 작품(읽는 순서) — 무한 스크롤 편수 계산용.
 */
export type WallRow<T> =
  | { kind: 'head'; key: string; label: string; count: number }
  | { kind: 'cells'; key: string; items: T[]; slots: WallSlot<T>[]; units: number };

/**
 * 벽 행 — 관람일순이면 연도 명패 + 그 해의 띠, 아니면 명패 없이.
 * bigFrames 면 평점 높은 작품(isBigFrame)을 2×2 칸 큰 액자로.
 */
export function wallRows<T extends Pick<WorkListItem, 'statusDate' | 'rating'>>(
  sorted: readonly T[],
  sort: WallSort,
  columns: number,
  { bigFrames = false }: { bigFrames?: boolean } = {},
): WallRow<T>[] {
  const rows: WallRow<T>[] = [];
  libraryGroups(sorted, sort === 'date').forEach((g, gi) => {
    const id = `${g.key}:${gi}`;
    if (g.label) rows.push({ kind: 'head', key: `h:${id}`, label: g.label, count: g.items.length });
    let line = 0;
    for (const band of packWall(g.items, columns, bigFrames ? isBigFrame : undefined)) {
      rows.push({
        kind: 'cells',
        key: `r:${id}:${line}`,
        items: band.slots.map((s) => s.item),
        slots: band.slots,
        units: band.units,
      });
      line += band.units;
    }
  });
  return rows;
}

/** 한 번에 불러오는 편수 (SCREENS 10 "18편씩") — 3열·6열 모두 줄이 딱 맞음 */
export const WALL_PAGE = 18;

/**
 * 앞에서 n편까지 — 줄 단위로 끊어서(n 을 넘긴 줄은 끝까지) 화면에 붙일 줄과 그 안의 편수.
 * 다음 묶음은 n + WALL_PAGE.
 */
export function takeWall<T>(
  rows: readonly WallRow<T>[],
  n: number,
): { rows: WallRow<T>[]; shown: number; done: boolean } {
  const out: WallRow<T>[] = [];
  let shown = 0;
  for (const r of rows) {
    if (r.kind === 'cells') {
      if (shown >= n) {
        // 잘린 끝에 명패만 남지 않게
        while (out.length && out[out.length - 1].kind === 'head') out.pop();
        return { rows: out, shown, done: false };
      }
      shown += r.items.length;
    }
    out.push(r);
  }
  return { rows: out, shown, done: true };
}

/** 끝 문구 — "48편 중 18편" / 다 보였으면 "48편" */
export const wallCountLabel = (shown: number, total: number) => countLabel(shown, total, '편');

// ───────────────────────── W4 요약 카드 ─────────────────────────

/**
 * 요약 카드 왼쪽 위치 — 고른 액자 오른쪽, 자리가 없으면 왼쪽, 그것도 없으면 폭 안으로 밀어 넣음.
 * 위치는 줄 왼쪽 끝 기준 px.
 */
export function popoverLeft(
  index: number,
  cell: number,
  gap: number,
  cardWidth: number,
  width: number,
): number {
  return popoverLeftAt(index * (cell + gap), cell, gap, cardWidth, width);
}

/** 액자 왼쪽 x · 폭으로 — 살롱 · 큰 액자처럼 칸 위치와 액자 위치가 다를 때 */
export function popoverLeftAt(
  x: number,
  frameWidth: number,
  gap: number,
  cardWidth: number,
  width: number,
): number {
  const right = x + frameWidth + gap / 2;
  if (right + cardWidth <= width) return right;
  const left = x - gap / 2 - cardWidth;
  if (left >= 0) return left;
  return Math.max(0, Math.min(width - cardWidth, x));
}
