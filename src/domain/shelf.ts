/**
 * 11 책장 · W5 책 서재 — 책등 규칙 (PLANNING §4.6 · §7.2, SCREENS 11 · W5).
 * 작품당 책 한 권, 모두 최신 회차 판본 기준(§2.3 — v_work_summary.edition_id).
 *
 * - 높이: 판형 세로(mm) 비례, 없으면 신국판
 * - 두께: 실제 두께 → 쪽수로 추정 → 기본값, 화면에서 읽히도록 최소·최대로 자름
 * - 색: 사용자 오버라이드 > 판본 책등 색 > 표지 대표색 첫 색 > 분야(장르) 색
 * - 글자색: 책등 색 밝기로 검정/흰색 중 대비가 큰 쪽
 * - 선반: 폭에 맞춰 칸을 나누고 묶음(연도)의 마지막 칸 끝에 북엔드(꾸미기에서 끌 수 있음)
 * - 소품(꾸미기 21, P2): 화분 · 조명을 두 칸에 하나씩 번갈아 — shelfPropFor
 */
import { DEFAULT_BOOK_HEIGHT_MM, estimateThicknessMm } from './bookSize';
import { genreColor } from './genre';
import type { LibraryGroup } from './library';
import type { WorkListItem } from './workList';

// ───────────────────────── 색 ─────────────────────────

/** DB 제약(user_cover_overrides_spine_color_format)과 같은 모양 — "#RRGGBB" */
const HEX = /^#[0-9A-Fa-f]{6}$/;

export const isSpineColor = (v: string | null | undefined): v is string => !!v && HEX.test(v);

/** 저장 전 정리 — "#rrggbb" → "#RRGGBB", 모양이 다르면 null */
export function normalizeSpineColor(v: string | null | undefined): string | null {
  const s = v?.trim();
  return isSpineColor(s) ? s.toUpperCase() : null;
}

export type SpineColorSource = 'override' | 'edition' | 'palette' | 'genre';

/** 책등 재료 — 리스트 한 행(WorkListItem.spine)에 같이 실림. 책만 있음 */
export type SpineInfo = {
  heightMm: number | null;
  thicknessMm: number | null;
  pageCount: number | null;
  /** 판본에 캐시된 책등 색 (외부·직접 등록) */
  editionColor: string | null;
  /** 사용자가 고른 책등 색 (user_cover_overrides.spine_color) */
  overrideColor: string | null;
  /** 사용자가 찍은 책등 사진 — 서명 URL (user_cover_overrides.spine_image_path, domain/spinePhoto) */
  photoUrl?: string | null;
  /** 사진 디스크 캐시 키 — 서명 URL 은 매번 바뀌므로 Storage 경로 */
  photoCacheKey?: string | null;
};

type ColorInput = Pick<WorkListItem, 'palette' | 'genres'> & { spine?: SpineInfo | null };

/** 책등 색 — 오버라이드 > 판본 > 표지 대표색 첫 색 > 첫 장르 색(없으면 '기타'). 책등은 물건이라 라이트 장르색 */
export function spineColor(item: ColorInput): { color: string; source: SpineColorSource } {
  const o = item.spine?.overrideColor;
  if (isSpineColor(o)) return { color: o.toUpperCase(), source: 'override' };
  const e = item.spine?.editionColor;
  if (isSpineColor(e)) return { color: e.toUpperCase(), source: 'edition' };
  const p = item.palette?.find(isSpineColor);
  if (p) return { color: p.toUpperCase(), source: 'palette' };
  return { color: genreColor(item.genres[0] ?? 'etc', 'light'), source: 'genre' };
}

/** WCAG 상대 휘도 (0 검정 ~ 1 흰색) */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const SPINE_TEXT_DARK = '#1A1A1A';
export const SPINE_TEXT_LIGHT = '#FFFFFF';

/** 책등 글자색 — 검정·흰색 중 대비가 큰 쪽 */
export function spineTextColor(background: string): string {
  return contrastRatio(background, SPINE_TEXT_DARK) >= contrastRatio(background, SPINE_TEXT_LIGHT)
    ? SPINE_TEXT_DARK
    : SPINE_TEXT_LIGHT;
}

/** 책등 색 고르기(길게 누르기) — 표지 대표색 먼저, 이어서 책장에 흔한 색 */
export const SPINE_SWATCHES = [
  '#1F2A44', // 네이비
  '#7A2E2E', // 버건디
  '#2F4A3A', // 포레스트
  '#C9A227', // 머스터드
  '#E9E1D0', // 크림
  '#F7F7F5', // 화이트
  '#2B2B2B', // 블랙
  '#8A8D91', // 그레이
  '#B5654A', // 테라코타
  '#6D8FB3', // 스카이
  '#D8A7B1', // 로즈
  '#5B4636', // 브라운
] as const;

export function spineColorChoices(palette: readonly string[] | null): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of [...(palette ?? []), ...SPINE_SWATCHES]) {
    const hex = normalizeSpineColor(c);
    if (hex && !seen.has(hex)) {
      seen.add(hex);
      out.push(hex);
    }
  }
  return out;
}

// ───────────────────────── 크기 ─────────────────────────

/** 쪽수도 두께도 모를 때 (300쪽 안팎 단행본) */
export const DEFAULT_THICKNESS_MM = 17;
/** 판형 높이 범위 — 이상한 값(잘못 읽은 크기)이 책장을 깨지 않게 */
const MIN_HEIGHT_MM = 110;
const MAX_HEIGHT_MM = 330;

/** 화면 비율 — 높이는 실제 비례, 두께는 세로쓰기 글자가 들어가게 과장 */
export type SpineScale = {
  /** 판형 1mm → px (높이) */
  heightPxPerMm: number;
  /** 두께 1mm → px */
  thicknessPxPerMm: number;
  minThickness: number;
  maxThickness: number;
};

/** iOS 11 — 신국판 225mm ≈ 140px, 300쪽 ≈ 22px */
export const SHELF_SCALE_MOBILE: SpineScale = {
  heightPxPerMm: 0.62,
  thicknessPxPerMm: 1.3,
  minThickness: 16,
  maxThickness: 44,
};

/** W5 — 신국판 225mm ≈ 180px */
export const SHELF_SCALE_WEB: SpineScale = {
  heightPxPerMm: 0.8,
  thicknessPxPerMm: 1.6,
  minThickness: 20,
  maxThickness: 56,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 판형 높이(mm) — 없으면 신국판 */
export function spineHeightMm(spine: SpineInfo | null | undefined): number {
  const h = spine?.heightMm;
  return h && h > 0 ? clamp(h, MIN_HEIGHT_MM, MAX_HEIGHT_MM) : DEFAULT_BOOK_HEIGHT_MM;
}

/** 두께(mm) — 실제 값 → 쪽수 추정 → 기본값 */
export function spineThicknessMm(spine: SpineInfo | null | undefined): number {
  const t = spine?.thicknessMm;
  if (t && t > 0) return t;
  return estimateThicknessMm(spine?.pageCount) ?? DEFAULT_THICKNESS_MM;
}

export function spineSize(
  spine: SpineInfo | null | undefined,
  scale: SpineScale,
): { width: number; height: number } {
  return {
    width: Math.round(
      clamp(
        spineThicknessMm(spine) * scale.thicknessPxPerMm,
        scale.minThickness,
        scale.maxThickness,
      ),
    ),
    height: Math.round(spineHeightMm(spine) * scale.heightPxPerMm),
  };
}

// ───────────────────────── 세로쓰기 ─────────────────────────

/**
 * 세로쓰기 글자 — 한 글자씩 위에서 아래로 (한국 도서 책등 관례).
 * 공백은 하나로 줄이고, maxChars 를 넘으면 마지막 칸을 '⋮'로.
 */
export function verticalChars(text: string | null | undefined, maxChars: number): string[] {
  const chars = Array.from((text ?? '').trim().replace(/\s+/g, ' '));
  const n = Math.max(0, Math.floor(maxChars));
  if (chars.length <= n) return chars;
  if (n <= 1) return n === 1 ? ['⋮'] : [];
  const cut = chars.slice(0, n - 1);
  while (cut.length && cut[cut.length - 1] === ' ') cut.pop();
  return [...cut, '⋮'];
}

// ───────────────────────── 책 한 권 ─────────────────────────

export type ShelfBook<T extends ShelfItem = WorkListItem> = {
  item: T;
  width: number;
  height: number;
  color: string;
  colorSource: SpineColorSource;
  textColor: string;
  /** 지금 읽는 중 → 책등 위 빨간 책갈피 */
  reading: boolean;
  /** 읽을 예정 → 반투명 */
  planned: boolean;
  /** 책등 사진 — 있으면 색 · 세로쓰기 대신 사진 (못 받으면 null → 색으로) */
  photo: { uri: string; cacheKey: string | null } | null;
};

export type ShelfItem = Pick<WorkListItem, 'workId' | 'palette' | 'genres' | 'status'> & {
  spine?: SpineInfo | null;
};

export function toShelfBook<T extends ShelfItem>(item: T, scale: SpineScale): ShelfBook<T> {
  const { color, source } = spineColor(item);
  return {
    item,
    ...spineSize(item.spine, scale),
    color,
    colorSource: source,
    textColor: spineTextColor(color),
    reading: item.status === 'in_progress',
    planned: item.status === 'planned',
    photo: item.spine?.photoUrl
      ? { uri: item.spine.photoUrl, cacheKey: item.spine.photoCacheKey ?? null }
      : null,
  };
}

// ───────────────────────── 선반 ─────────────────────────

export type ShelfMetrics = {
  /** 선반 안쪽 폭 (px) */
  width: number;
  /** 책 사이 간격 */
  gap: number;
  /** 북엔드 폭 */
  bookendWidth: number;
  /** 묶음 마지막 칸에 북엔드를 세울지 (기본 켬) */
  bookend?: boolean;
  /** 소품(화분 · 조명) 하나가 차지하는 폭 */
  propWidth?: number;
};

// ───────────────────────── 소품 ─────────────────────────

/** 책 사이에 놓는 소품 — 북엔드는 묶음 끝에 따로 */
export type ShelfPropKind = 'plant' | 'lamp';

/** 소품을 놓는 간격 — 전체 칸 번호(0부터) 기준 두 칸에 하나 (1, 3, 5…번째 칸) */
export const SHELF_PROP_EVERY = 2;

/**
 * 이 칸에 놓을 소품 — 전체 칸 번호(묶음과 상관없이 위에서부터 0, 1, 2…)로 정함.
 * 두 칸마다 하나(첫 칸은 비워 책이 먼저 보이게), 켠 소품을 화분 → 조명 차례로 번갈아.
 * 화분은 칸 오른쪽 끝(북엔드 바깥), 조명은 칸 왼쪽 끝 — shelfPropSide.
 * 같은 목록이면 언제나 같은 자리(무한 스크롤로 칸을 더 붙여도 앞 칸 소품은 그대로).
 */
export function shelfPropFor(
  index: number,
  on: { plant: boolean; lamp: boolean },
): ShelfPropKind | null {
  const kinds = (['plant', 'lamp'] as const).filter((k) => on[k]);
  if (!kinds.length || index % SHELF_PROP_EVERY !== SHELF_PROP_EVERY - 1) return null;
  return kinds[Math.floor(index / SHELF_PROP_EVERY) % kinds.length];
}

export const shelfPropSide = (kind: ShelfPropKind): 'left' | 'right' =>
  kind === 'lamp' ? 'left' : 'right';

/** 소품 · 북엔드를 켜고 끄는 값 (decor.ShelfProps 와 같은 모양) */
export type ShelfPropsOn = { bookend: boolean; plant: boolean; lamp: boolean };

const NO_PROPS: ShelfPropsOn = { bookend: true, plant: false, lamp: false };

const rowWidth = (books: readonly { width: number }[], gap: number) =>
  books.reduce((sum, b, i) => sum + b.width + (i ? gap : 0), 0);

/**
 * 한 묶음의 책을 선반 칸으로 — 앞에서부터 폭이 찰 때까지 채우고 다음 칸으로.
 * reserve(i) 는 i 번째 칸에서 소품이 먼저 차지하는 폭(간격 포함) — 그만큼 책을 덜 꽂음.
 * 마지막 칸에는 북엔드 자리가 있어야 함(켰을 때): 모자라면 마지막 책을 새 칸으로 넘김.
 */
export function splitShelves<B extends { width: number }>(
  books: readonly B[],
  { width, gap, bookendWidth, bookend = true }: ShelfMetrics,
  reserve: (row: number) => number = () => 0,
): B[][] {
  const rows: B[][] = [];
  let cur: B[] = [];
  let used = 0;
  for (const b of books) {
    const add = (cur.length ? gap : 0) + b.width;
    if (cur.length && used + add > width - reserve(rows.length)) {
      rows.push(cur);
      cur = [];
      used = 0;
    }
    used += (cur.length ? gap : 0) + b.width;
    cur.push(b);
  }
  if (cur.length) rows.push(cur);

  const li = rows.length - 1;
  const last = rows[li];
  if (
    bookend &&
    last &&
    last.length > 1 &&
    rowWidth(last, gap) + gap + bookendWidth > width - reserve(li)
  ) {
    rows.push([last.pop()!]);
  }
  return rows;
}

export type ShelfRow<B> =
  | { kind: 'plaque'; key: string; label: string; count: number }
  | {
      kind: 'shelf';
      key: string;
      books: B[];
      bookend: boolean;
      /** 이 칸의 소품 (화분은 오른쪽 끝, 조명은 왼쪽 끝) */
      prop: ShelfPropKind | null;
    };

/**
 * 묶음(연도) → 명패 + 선반 칸들. 북엔드를 켜면 묶음마다 마지막 칸 끝에,
 * 화분 · 조명을 켜면 전체 칸 번호로 두 칸에 하나씩(shelfPropFor) — 그 칸은 소품 폭만큼 책을 덜 꽂음.
 */
export function shelfRows<T, B extends { width: number }>(
  groups: readonly LibraryGroup<T>[],
  toBook: (item: T) => B,
  metrics: ShelfMetrics,
  props: ShelfPropsOn = NO_PROPS,
): ShelfRow<B>[] {
  const rows: ShelfRow<B>[] = [];
  const propWidth = metrics.propWidth ?? 0;
  const m = { ...metrics, bookend: props.bookend };
  let n = 0; // 전체 칸 번호
  groups.forEach((g, gi) => {
    const id = `${g.key}:${gi}`;
    if (g.label)
      rows.push({ kind: 'plaque', key: `p:${id}`, label: g.label, count: g.items.length });
    const start = n;
    const prop = (i: number) => (propWidth > 0 ? shelfPropFor(start + i, props) : null);
    const shelves = splitShelves(g.items.map(toBook), m, (i) =>
      prop(i) ? propWidth + metrics.gap : 0,
    );
    shelves.forEach((books, i) =>
      rows.push({
        kind: 'shelf',
        key: `s:${id}:${i}`,
        books,
        bookend: props.bookend && i === shelves.length - 1,
        prop: prop(i),
      }),
    );
    n += shelves.length;
  });
  return rows;
}

/** 칸 단위 무한 스크롤 — 처음과 끝에 닿을 때마다 이만큼 더 */
export const SHELF_PAGE = 6;

/**
 * 앞에서 선반 n칸까지(그 사이 명패 포함)만 — 화면에 붙일 행과 그 안의 권수.
 * n 이 전체 칸 수 이상이면 전부.
 */
export function takeShelves<B>(
  rows: readonly ShelfRow<B>[],
  shelves: number,
): { rows: ShelfRow<B>[]; books: number; done: boolean } {
  const out: ShelfRow<B>[] = [];
  let seen = 0;
  let books = 0;
  for (const r of rows) {
    if (r.kind === 'shelf') {
      if (seen >= shelves) return { rows: trimPlaque(out), books, done: false };
      seen += 1;
      books += r.books.length;
    }
    out.push(r);
  }
  return { rows: out, books, done: true };
}

/** 잘린 끝에 명패만 덩그러니 남지 않게 */
function trimPlaque<B>(rows: ShelfRow<B>[]): ShelfRow<B>[] {
  while (rows.length && rows[rows.length - 1].kind === 'plaque') rows.pop();
  return rows;
}

/** 끝 문구 — "86권 중 24권" / 다 보였으면 "86권". 포스터 벽은 unit '편' */
export function countLabel(shown: number, total: number, unit: string): string {
  return shown >= total
    ? `${total.toLocaleString()}${unit}`
    : `${total.toLocaleString()}${unit} 중 ${shown.toLocaleString()}${unit}`;
}

export const shelfCountLabel = (shown: number, total: number) => countLabel(shown, total, '권');

// ───────────────────────── 정렬 ─────────────────────────

/** SCREENS 11 정렬 + 날짜순(기본, 연도 명패로 묶음) */
export type ShelfSort = 'date' | 'title' | 'author' | 'published' | 'publisher' | 'height';

export const SHELF_SORTS: readonly ShelfSort[] = [
  'date',
  'title',
  'author',
  'published',
  'publisher',
  'height',
];

export const SHELF_SORT_LABEL: Record<ShelfSort, string> = {
  date: '읽은 날순',
  title: '제목순',
  author: '작가순',
  published: '출판순',
  publisher: '출판사순',
  height: '책 높이순',
};

const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });

type Sortable = Pick<
  WorkListItem,
  'workId' | 'title' | 'creators' | 'publisher' | 'releaseDate' | 'statusDate'
> & { spine?: SpineInfo | null };

/** 가나다순, 없는 값은 맨 뒤 (포스터 벽 정렬도 씀) */
export function compareText(a: string | null | undefined, b: string | null | undefined): number {
  if (a === b) return 0;
  if (!a) return 1; // 없는 값은 맨 뒤
  if (!b) return -1;
  return collator.compare(a, b);
}

/** 큰 값(최근) 먼저, 없는 값은 맨 뒤 */
export function compareDesc(a: string | number | null, b: string | number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? 1 : -1;
}

/** 제목 가나다순 → 같으면 id (정렬 끝 기준) */
export const byTitle = (
  a: Pick<Sortable, 'title' | 'workId'>,
  b: Pick<Sortable, 'title' | 'workId'>,
) => collator.compare(a.title, b.title) || (a.workId < b.workId ? -1 : a.workId > b.workId ? 1 : 0);

/**
 * 책장 정렬 — 같으면 제목순, 값이 없는 책은 맨 뒤.
 * 날짜순·출판순은 최근 먼저, 책 높이순은 큰 책 먼저, 나머지는 가나다순.
 */
export function sortShelf<T extends Sortable>(items: readonly T[], sort: ShelfSort): T[] {
  const cmp: (a: T, b: T) => number = {
    date: (a: T, b: T) => compareDesc(a.statusDate, b.statusDate),
    title: () => 0,
    author: (a: T, b: T) => compareText(a.creators[0], b.creators[0]),
    published: (a: T, b: T) => compareDesc(a.releaseDate, b.releaseDate),
    publisher: (a: T, b: T) => compareText(a.publisher, b.publisher),
    height: (a: T, b: T) => spineHeightMm(b.spine) - spineHeightMm(a.spine),
  }[sort];
  return [...items].sort((a, b) => cmp(a, b) || byTitle(a, b));
}
