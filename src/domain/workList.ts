/**
 * 08 리스트 · 16 필터 시트 — PLANNING §4.4 / SCREENS 08 · 16.
 * 작품 1행(v_work_summary) 단위로 범위·상태 탭, 필터, 정렬, 내 기록 검색을 거름.
 * 개인 기록 규모(수천 건 이하)라 화면에서 바로 계산 → 필터를 바꿀 때마다 "결과 N개"가 즉시 갱신됨.
 */
import { formatDotDate } from './detail';
import type { CommonGenre } from './genreMap';
import { RATING_MAX, RATING_MIN } from './rating';
import { matchesQuery } from './review';
import type { SearchScope } from './search';
import type { SpineInfo } from './shelf';
import { DATE_FIELD } from './status';
import type { IsoDate, RecordDates, RecordStatus, WorkType } from './types';

export type PersonRole = 'director' | 'author' | 'publisher';

export type Person = { role: PersonRole; name: string };

/** 리스트 한 행 — 작품 정보 + 최신 회차(대표) 기록 + 모든 회차 요약 */
export type WorkListItem = {
  workId: string;
  type: WorkType;
  title: string;
  originalTitle: string | null;
  /** 감독 / 저자 (번역자 제외) */
  creators: string[];
  /** 책: 최신 회차 판본의 출판사 */
  publisher: string | null;
  genres: CommonGenre[];
  /** 개봉일 / 출간일 (책은 판본 출간일 먼저) */
  releaseDate: IsoDate | null;
  coverUrl: string | null;
  coverCacheKey?: string;
  palette: string[] | null;
  /** 책: 최신 회차 판본 (책등 색 오버라이드 대상) */
  editionId?: string | null;
  /** 책: 책등 재료 (11 책장 · W5) — 영화는 없음 */
  spine?: SpineInfo | null;

  latestRecordId: string;
  latestRound: number;
  /** 책: 최신 회차의 현재 페이지 (진행률, domain/progress) */
  currentPage?: number | null;
  /** 책: 최신 회차 판본 쪽수 */
  pageCount?: number | null;
  status: RecordStatus;
  /** 대표 평점 = 최신 회차 평점 (결정 #8) */
  rating: number | null;
  /** 최신 회차의 현재 상태 날짜 — 행에 보이는 날짜 */
  statusDate: IsoDate | null;
  roundCount: number;
  reviewCount: number;
  quoteCount: number;
  /** 첫 회차를 만든 시각 (등록순) */
  firstRecordedAt: string;
  /** 회차가 마지막으로 바뀐 시각 (최근 기록순) */
  lastActivityAt: string;
  /** 살아 있는 회차마다의 현재 상태 날짜 (없는 회차는 빠짐) — 기간 필터 */
  roundDates: IsoDate[];
  /** 살아 있는 회차 태그를 모두 합친 것 (중복 없음) — 태그 필터 */
  tags: string[];
};

// ───────────────────────── 탭 ─────────────────────────

export type StatusTab = 'all' | RecordStatus;

export type ListTabs = { scope: SearchScope; status: StatusTab };

export const DEFAULT_TABS: ListTabs = { scope: 'all', status: 'all' };

/** 상태 탭 글자 — 범위가 영화/책이면 그 문구, 전체면 공통 문구 */
export function statusTabLabel(scope: SearchScope, status: StatusTab): string {
  if (status === 'all') return '전체';
  if (scope === 'movie') return { planned: '볼 예정', in_progress: '보는 중', done: '봄' }[status];
  if (scope === 'book')
    return { planned: '읽을 예정', in_progress: '읽는 중', done: '읽음' }[status];
  return { planned: '예정', in_progress: '진행 중', done: '완료' }[status];
}

// ───────────────────────── 필터 (16) ─────────────────────────

export type RatingRange = { min: number; max: number };
export const FULL_RATING_RANGE: RatingRange = { min: RATING_MIN, max: RATING_MAX };

export type ListFilter = {
  /** 여러 개 고르면 그중 하나라도 맞으면 */
  genres: CommonGenre[];
  /** 감독·작가·출판사 — 여러 명이면 그중 하나라도 */
  people: Person[];
  /** 0.5~5.0 전체 범위면 거르지 않음(평점 없는 작품 포함). 좁히면 평점 없는 작품은 빠짐 */
  rating: RatingRange;
  /** 시작–끝(포함). 어느 회차든 현재 상태 날짜가 이 안에 있으면 */
  from: IsoDate | null;
  to: IsoDate | null;
  hasReview: boolean;
  hasQuote: boolean;
  multiRound: boolean;
  /** 태그 — 여러 개 고르면 그중 하나라도 붙은 작품 */
  tags: string[];
};

export const EMPTY_FILTER: ListFilter = {
  genres: [],
  people: [],
  rating: FULL_RATING_RANGE,
  from: null,
  to: null,
  hasReview: false,
  hasQuote: false,
  multiRound: false,
  tags: [],
};

const isFullRange = (r: RatingRange) => r.min <= RATING_MIN && r.max >= RATING_MAX;

export const samePerson = (a: Person, b: Person) => a.role === b.role && a.name === b.name;

/** 이 작품에 걸린 사람들 — 영화 감독, 책 저자·출판사 */
export function workPeople(item: Pick<WorkListItem, 'type' | 'creators' | 'publisher'>): Person[] {
  const role: PersonRole = item.type === 'movie' ? 'director' : 'author';
  const people: Person[] = item.creators.map((name) => ({ role, name }));
  if (item.publisher) people.push({ role: 'publisher', name: item.publisher });
  return people;
}

export function matchesTabs(item: WorkListItem, tabs: ListTabs): boolean {
  if (tabs.scope !== 'all' && item.type !== tabs.scope) return false;
  if (tabs.status !== 'all' && item.status !== tabs.status) return false;
  return true;
}

export function matchesFilter(item: WorkListItem, f: ListFilter): boolean {
  if (f.genres.length && !item.genres.some((g) => f.genres.includes(g))) return false;
  if (f.people.length) {
    const mine = workPeople(item);
    if (!f.people.some((p) => mine.some((m) => samePerson(m, p)))) return false;
  }
  if (!isFullRange(f.rating)) {
    if (item.rating === null || item.rating < f.rating.min || item.rating > f.rating.max) {
      return false;
    }
  }
  if (f.from || f.to) {
    const inPeriod = item.roundDates.some((d) => (!f.from || d >= f.from) && (!f.to || d <= f.to));
    if (!inPeriod) return false;
  }
  if (f.hasReview && item.reviewCount === 0) return false;
  if (f.hasQuote && item.quoteCount === 0) return false;
  if (f.multiRound && item.roundCount < 2) return false;
  if (f.tags.length && !item.tags.some((t) => f.tags.includes(t))) return false;
  return true;
}

/** 필터 버튼 숫자 — 조건 종류별로 하나씩 (장르 3개 골라도 1) */
export function activeFilterCount(f: ListFilter): number {
  return [
    f.genres.length > 0,
    f.people.length > 0,
    !isFullRange(f.rating),
    !!(f.from || f.to),
    f.hasReview,
    f.hasQuote,
    f.multiRound,
    f.tags.length > 0,
  ].filter(Boolean).length;
}

export type FilterChip = { key: string; label: string };

export const PERSON_ROLE_LABEL: Record<PersonRole, string> = {
  director: '감독',
  author: '작가',
  publisher: '출판사',
};

export function ratingLabel(r: RatingRange): string {
  const f = (v: number) => v.toFixed(1);
  return r.min === r.max ? `★ ${f(r.min)}` : `★ ${f(r.min)}–${f(r.max)}`;
}

export function periodLabel(from: IsoDate | null, to: IsoDate | null): string {
  if (from && to) return `${formatDotDate(from)} – ${formatDotDate(to)}`;
  if (from) return `${formatDotDate(from)}부터`;
  if (to) return `${formatDotDate(to)}까지`;
  return '전체 기간';
}

/** 08 적용된 필터 칩 — 하나씩 ✕로 해제 (removeChip) */
export function filterChips(f: ListFilter, genreName: (g: CommonGenre) => string): FilterChip[] {
  const chips: FilterChip[] = [];
  for (const g of f.genres) chips.push({ key: `genre:${g}`, label: genreName(g) });
  f.people.forEach((p, i) => chips.push({ key: `person:${i}`, label: p.name }));
  if (!isFullRange(f.rating)) chips.push({ key: 'rating', label: ratingLabel(f.rating) });
  if (f.from || f.to) chips.push({ key: 'period', label: periodLabel(f.from, f.to) });
  if (f.hasReview) chips.push({ key: 'hasReview', label: '리뷰 있음' });
  if (f.hasQuote) chips.push({ key: 'hasQuote', label: '문장 있음' });
  if (f.multiRound) chips.push({ key: 'multiRound', label: '여러 번' });
  for (const t of f.tags) chips.push({ key: `tag:${t}`, label: `#${t}` });
  return chips;
}

export function removeChip(f: ListFilter, key: string): ListFilter {
  // 태그에는 ':' 가 들어갈 수 있어 첫 ':' 에서만 나눔
  const at = key.indexOf(':');
  const kind = at < 0 ? key : key.slice(0, at);
  const value = at < 0 ? undefined : key.slice(at + 1);
  switch (kind) {
    case 'genre':
      return { ...f, genres: f.genres.filter((g) => g !== value) };
    case 'person':
      return { ...f, people: f.people.filter((_, i) => String(i) !== value) };
    case 'tag':
      return { ...f, tags: f.tags.filter((t) => t !== value) };
    case 'rating':
      return { ...f, rating: FULL_RATING_RANGE };
    case 'period':
      return { ...f, from: null, to: null };
    case 'hasReview':
    case 'hasQuote':
    case 'multiRound':
      return { ...f, [kind]: false };
    default:
      return f;
  }
}

export function toggleIn<T>(list: readonly T[], value: T, same = (a: T, b: T) => a === b): T[] {
  return list.some((x) => same(x, value)) ? list.filter((x) => !same(x, value)) : [...list, value];
}

// ───────────────────────── 감독·작가·출판사 검색 (16) ─────────────────────────

export type PersonOption = Person & { count: number };

/** 내 기록에 나오는 사람들 — 작품 수 많은 순 */
export function collectPeople(items: readonly WorkListItem[]): PersonOption[] {
  const map = new Map<string, PersonOption>();
  for (const item of items) {
    for (const p of workPeople(item)) {
      const key = `${p.role}:${p.name}`;
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { ...p, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || collator.compare(a.name, b.name));
}

export function searchPeople(
  people: readonly PersonOption[],
  query: string,
  exclude: readonly Person[] = [],
  limit = 8,
): PersonOption[] {
  if (!query.trim()) return [];
  return people
    .filter((p) => matchesQuery([p.name], query) && !exclude.some((e) => samePerson(e, p)))
    .slice(0, limit);
}

// ───────────────────────── 내 기록 검색 ─────────────────────────

/**
 * 내 기록 텍스트 검색 — 제목·원제·감독/작가는 화면에서 바로,
 * 리뷰·문장 내용은 서버(pg_trgm, search_my_records)가 돌려준 작품 id 로.
 */
export function matchesText(
  item: WorkListItem,
  query: string,
  serverMatches: ReadonlySet<string> | null,
): boolean {
  if (!query.trim()) return true;
  if (serverMatches?.has(item.workId)) return true;
  return matchesQuery([item.title, item.originalTitle, ...item.creators], query);
}

// ───────────────────────── 정렬 ─────────────────────────

export type ListSort =
  | 'recent'
  | 'date'
  | 'title'
  | 'rating'
  | 'release'
  | 'created'
  /** W17 표 열 정렬만 — 회차 수 · 리뷰 수 · 문장 수 */
  | 'rounds'
  | 'reviews'
  | 'quotes';

/** 08 정렬 메뉴 (모바일·웹 공통) — 'rounds'·'reviews'·'quotes' 는 W17 열 제목으로만 */
export const LIST_SORTS: readonly ListSort[] = [
  'recent',
  'date',
  'title',
  'rating',
  'release',
  'created',
];

export const LIST_SORT_LABEL: Record<ListSort, string> = {
  recent: '최근 기록순',
  date: '날짜순',
  title: '제목순',
  rating: '평점순',
  release: '개봉·출간일순',
  created: '등록순',
  rounds: '회차 많은 순',
  reviews: '리뷰 많은 순',
  quotes: '문장 많은 순',
};

/** 큰 값 먼저(desc) / 작은 값 먼저(asc) — 어느 쪽이든 없는 값은 맨 뒤 */
export type SortDir = 'asc' | 'desc';

const collator = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });

function compareNullsLast<T extends string | number>(
  a: T | null,
  b: T | null,
  dir: SortDir,
): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const asc = a < b ? -1 : 1;
  return dir === 'asc' ? asc : -asc;
}

const byTitle = (a: WorkListItem, b: WorkListItem) =>
  collator.compare(a.title, b.title) || (a.workId < b.workId ? -1 : 1);

const KEY: Record<Exclude<ListSort, 'title'>, (w: WorkListItem) => string | number | null> = {
  recent: (w) => w.lastActivityAt,
  date: (w) => w.statusDate,
  rating: (w) => w.rating,
  release: (w) => w.releaseDate,
  created: (w) => w.firstRecordedAt,
  rounds: (w) => w.roundCount,
  reviews: (w) => w.reviewCount,
  quotes: (w) => w.quoteCount,
};

/** 정렬마다 처음 방향 — 제목은 가나다순, 나머지는 큰 값(최신·높은) 먼저 */
export function defaultSortDir(sort: ListSort): SortDir {
  return sort === 'title' ? 'asc' : 'desc';
}

/**
 * 정렬 — 같은 값이면 제목순 (원본은 그대로). dir 을 주지 않으면 08 과 같은 처음 방향.
 * 방향을 뒤집어도 값이 없는 작품(날짜 없음·평점 없음)은 맨 뒤.
 */
export function sortWorks<T extends WorkListItem>(
  items: readonly T[],
  sort: ListSort,
  dir: SortDir = defaultSortDir(sort),
): T[] {
  if (sort === 'title') {
    return [...items].sort((a, b) => (dir === 'asc' ? byTitle(a, b) : byTitle(b, a)));
  }
  const key = KEY[sort];
  return [...items].sort((a, b) => compareNullsLast(key(a), key(b), dir) || byTitle(a, b));
}

// ───────────────────────── 한 번에 ─────────────────────────

export type ListQuery = {
  tabs: ListTabs;
  filter: ListFilter;
  sort: ListSort;
  /** 없으면 정렬마다 처음 방향 (08) */
  dir?: SortDir;
  text: string;
  serverMatches: ReadonlySet<string> | null;
};

/** 탭 · 필터 · 검색만 (정렬 없이) — 16 "결과 N개" */
export function filterWorks(
  items: readonly WorkListItem[],
  q: Omit<ListQuery, 'sort'>,
): WorkListItem[] {
  return items.filter(
    (it) =>
      matchesTabs(it, q.tabs) &&
      matchesFilter(it, q.filter) &&
      matchesText(it, q.text, q.serverMatches),
  );
}

export function applyListQuery(items: readonly WorkListItem[], q: ListQuery): WorkListItem[] {
  return sortWorks(filterWorks(items, q), q.sort, q.dir);
}

// ───────────────────────── 행 표시 ─────────────────────────

/** 회차 하나의 현재 상태 날짜 */
export function roundStatusDate(r: RecordDates & { status: RecordStatus }): IsoDate | null {
  return r[DATE_FIELD[r.status]];
}

/** 행 날짜 — 없으면 "날짜 없음" (SCREENS 08) */
export function rowDateLabel(item: Pick<WorkListItem, 'statusDate'>): string {
  return item.statusDate ? formatDotDate(item.statusDate) : '날짜 없음';
}

/** 행 메타 — 영화: 감독 · 장르 / 책: 작가 · 출판사 · 장르 */
export function rowMeta(
  item: Pick<WorkListItem, 'type' | 'creators' | 'publisher' | 'genres'>,
  genreName: (g: CommonGenre) => string,
): string {
  const creators = item.creators.slice(0, 2).join(', ') || null;
  const genre = item.genres[0] ? genreName(item.genres[0]) : null;
  const parts = item.type === 'movie' ? [creators, genre] : [creators, item.publisher, genre];
  return parts.filter(Boolean).join(' · ');
}

// ───────────────────────── 기간 빠른 선택 (16) ─────────────────────────

export type PeriodPreset = 'thisYear' | 'lastYear' | 'last3Months' | 'thisMonth';

export const PERIOD_PRESET_LABEL: Record<PeriodPreset, string> = {
  thisMonth: '이번 달',
  last3Months: '최근 3개월',
  thisYear: '올해',
  lastYear: '작년',
};

const pad = (n: number) => String(n).padStart(2, '0');
const lastDayOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 오늘(기기 시간대 YYYY-MM-DD) 기준 기간 — 끝은 그 기간의 마지막 날 */
export function periodPreset(preset: PeriodPreset, today: IsoDate): { from: IsoDate; to: IsoDate } {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  switch (preset) {
    case 'thisYear':
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case 'lastYear':
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    case 'thisMonth':
      return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}` };
    case 'last3Months': {
      const start = new Date(Date.UTC(y, m - 3, 1));
      return {
        from: `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-01`,
        to: `${y}-${pad(m)}-${pad(lastDayOfMonth(y, m))}`,
      };
    }
  }
}

/** 지금 기간이 어느 빠른 선택과 같은지 (칩 선택 표시) */
export function matchingPreset(
  from: IsoDate | null,
  to: IsoDate | null,
  today: IsoDate,
): PeriodPreset | null {
  for (const p of Object.keys(PERIOD_PRESET_LABEL) as PeriodPreset[]) {
    const r = periodPreset(p, today);
    if (r.from === from && r.to === to) return p;
  }
  return null;
}

/** 시작·끝 중 하나를 고르면 순서가 뒤집히지 않게 맞춤 */
export function setPeriodEnd(
  current: { from: IsoDate | null; to: IsoDate | null },
  end: 'from' | 'to',
  date: IsoDate,
): { from: IsoDate | null; to: IsoDate | null } {
  if (end === 'from') {
    return { from: date, to: current.to && current.to < date ? date : current.to };
  }
  return { from: current.from && current.from > date ? date : current.from, to: date };
}
