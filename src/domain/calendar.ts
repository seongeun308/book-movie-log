/**
 * 캘린더 노출 규칙 — PLANNING §2.2
 * 예정은 노출 안 함, 진행 중 = 시작일, 완료 = 완료일. 날짜가 없으면 노출 안 함.
 * DB 뷰 v_calendar_entries 와 결과가 같아야 함.
 */
import { addDays, diffDays, isWithin } from './date';
import type { IsoDate, RecordState, WorkType } from './types';

type CalendarSource = Pick<RecordState, 'status' | 'startedDate' | 'finishedDate' | 'deletedAt'>;

export function calendarDate(record: CalendarSource): IsoDate | null {
  if (record.deletedAt) return null;
  switch (record.status) {
    case 'planned':
      return null;
    case 'in_progress':
      return record.startedDate;
    case 'done':
      return record.finishedDate;
  }
}

export type CalendarEntry<T> = { date: IsoDate; record: T };

/** 기간(from~to, 양 끝 포함) 안에 표시될 회차들, 날짜순 */
export function calendarEntries<T extends CalendarSource>(
  records: readonly T[],
  from: IsoDate,
  to: IsoDate,
): CalendarEntry<T>[] {
  const out: CalendarEntry<T>[] = [];
  for (const record of records) {
    const date = calendarDate(record);
    if (date && isWithin(date, from, to)) out.push({ date, record });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function groupByDate<T>(entries: readonly CalendarEntry<T>[]): Map<IsoDate, T[]> {
  const map = new Map<IsoDate, T[]>();
  for (const e of entries) {
    const list = map.get(e.date);
    if (list) list.push(e.record);
    else map.set(e.date, [e.record]);
  }
  return map;
}

/** 홈 날짜 원·연간 점 색: 영화 / 책 / 둘 다 / 없음 */
export type DayKind = WorkType | 'both' | null;

export function dayKind(types: readonly WorkType[]): DayKind {
  const hasMovie = types.includes('movie');
  const hasBook = types.includes('book');
  if (hasMovie && hasBook) return 'both';
  if (hasMovie) return 'movie';
  if (hasBook) return 'book';
  return null;
}

/** 월간 칸: 썸네일 최대 2개 + "+N" */
export function cellPreview<T>(items: readonly T[], max = 2): { shown: T[]; more: number } {
  return { shown: items.slice(0, max), more: Math.max(0, items.length - max) };
}

/**
 * 설정 '읽는 중 기간 막대' — 진행 중이고 시작일이 있으면 시작일~오늘.
 * 완료가 되면 막대는 사라지고 완료일만 남음(현재 상태 날짜 규칙 유지).
 */
export function progressBar(
  record: CalendarSource,
  today: IsoDate,
): { from: IsoDate; to: IsoDate; days: number } | null {
  if (record.deletedAt || record.status !== 'in_progress' || !record.startedDate) return null;
  if (record.startedDate > today) return null;
  return { from: record.startedDate, to: today, days: diffDays(record.startedDate, today) + 1 };
}

/** 그 달의 날짜 목록 (1일~말일) */
export function monthDays(year: number, month: number): IsoDate[] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => addDays(first, i));
}

/** 일요일 시작 월간 격자 — 앞쪽 빈칸 수 */
export function leadingBlanks(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

// ───────────────────────── 07 · 07-1 · 07-2 기간 ─────────────────────────

/** 주 / 월 / 년 */
export type CalendarView = 'week' | 'month' | 'year';

export type Period = { view: CalendarView; from: IsoDate; to: IsoDate };

const pad2 = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number): IsoDate => `${y}-${pad2(m)}-${pad2(d)}`;
const partsOf = (date: IsoDate) => date.split('-').map(Number) as [number, number, number];
const weekday = (date: IsoDate) => {
  const [y, m, d] = partsOf(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** anchor 가 들어 있는 주(일~토) / 달 / 해 */
export function periodOf(view: CalendarView, anchor: IsoDate): Period {
  const [y, m] = partsOf(anchor);
  if (view === 'week') {
    const from = addDays(anchor, -weekday(anchor));
    return { view, from, to: addDays(from, 6) };
  }
  if (view === 'month') return { view, from: ymd(y, m, 1), to: ymd(y, m, lastDay(y, m)) };
  return { view, from: ymd(y, 1, 1), to: ymd(y, 12, 31) };
}

/** 이전(-1) / 다음(+1) 기간 — 스와이프·화살표 */
export function shiftPeriod(period: Period, delta: number): Period {
  const { view, from } = period;
  if (view === 'week') return periodOf(view, addDays(from, 7 * delta));
  const [y, m] = partsOf(from);
  if (view === 'month') {
    const idx = y * 12 + (m - 1) + delta;
    return periodOf(view, ymd(Math.floor(idx / 12), (idx % 12) + 1, 1));
  }
  return periodOf(view, ymd(y + delta, 1, 1));
}

/**
 * 그 주의 수요일이 속한 달·몇째 주 (주가 두 달에 걸칠 때 기준).
 * 주는 일~토라 수요일이 가운데 날 → 7일 중 4일 이상이 들어간 달로 센다.
 * (ISO 8601의 '목요일' 규칙은 월요일 시작 주 기준이라 여기서는 맞지 않음)
 */
export function weekOfMonth(weekStart: IsoDate): { year: number; month: number; week: number } {
  const [y, m, d] = partsOf(addDays(weekStart, 3));
  return { year: y, month: m, week: Math.ceil(d / 7) };
}

/** "11월 4주차 · 11.22 – 11.28" / "2026년 11월" / "2026년" */
export function periodLabel(period: Period): string {
  const [y, m] = partsOf(period.from);
  if (period.view === 'year') return `${y}년`;
  if (period.view === 'month') return `${y}년 ${m}월`;
  const { month, week } = weekOfMonth(period.from);
  const short = (d: IsoDate) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
  return `${month}월 ${week}주차 · ${short(period.from)} – ${short(period.to)}`;
}

/** 기간 목록 요약 머리 — "11월" / "11월 4주차" / "2026년" */
export function periodShortLabel(period: Period): string {
  if (period.view === 'year') return `${period.from.slice(0, 4)}년`;
  if (period.view === 'month') return `${Number(period.from.slice(5, 7))}월`;
  const { month, week } = weekOfMonth(period.from);
  return `${month}월 ${week}주차`;
}

export function periodDays(period: Period): IsoDate[] {
  return Array.from({ length: diffDays(period.from, period.to) + 1 }, (_, i) =>
    addDays(period.from, i),
  );
}

// ───────────────────────── 필터·요약 ─────────────────────────

/** 범례 탭 필터 — 전체 / 영화 / 책 */
export type TypeFilter = WorkType | 'all';

type Typed = { type: WorkType };

export function filterByType<T extends Typed>(items: readonly T[], filter: TypeFilter): T[] {
  return filter === 'all' ? [...items] : items.filter((i) => i.type === filter);
}

/** 회차별 집계 (§2.3) — 같은 작품을 두 번 보면 2편 */
export function countByType(items: readonly Typed[]): Record<WorkType, number> {
  const out = { movie: 0, book: 0 };
  for (const i of items) out[i.type] += 1;
  return out;
}

/** "11월 · 영화 6편 · 책 3권" — 0인 종류는 뺌 */
export function summaryText(label: string, counts: Record<WorkType, number>): string {
  const parts = [label];
  if (counts.movie) parts.push(`영화 ${counts.movie}편`);
  if (counts.book) parts.push(`책 ${counts.book}권`);
  if (parts.length === 1) parts.push('기록 없음');
  return parts.join(' · ');
}

/** 날짜 → 그날 기록 종류 (홈 원·연간 점 색) */
export function dayKinds<T extends Typed>(
  entries: readonly CalendarEntry<T>[],
): Map<IsoDate, DayKind> {
  const types = new Map<IsoDate, WorkType[]>();
  for (const e of entries) {
    const list = types.get(e.date);
    if (list) list.push(e.record.type);
    else types.set(e.date, [e.record.type]);
  }
  return new Map([...types].map(([d, t]) => [d, dayKind(t)]));
}

/** 07-2 "기록한 날 · N일" */
export function recordedDayCount(entries: readonly CalendarEntry<unknown>[]): number {
  return new Set(entries.map((e) => e.date)).size;
}

/**
 * 07-2 "올해 높게 평가한 작품" — 그 기간에 캘린더에 나온 작품(회차가 여러 번이어도 1개)을
 * 대표 평점(최신 회차, 결정 #8) 높은 순으로. 평점 없는 작품은 뺌.
 * 같은 평점이면 그 기간 마지막 기록일이 늦은 순 → 제목순.
 */
export function topRated<T extends { workId: string; title: string }>(
  entries: readonly CalendarEntry<T>[],
  ratingOf: (workId: string) => number | null | undefined,
  limit = 5,
): { item: T; rating: number }[] {
  const latest = new Map<string, CalendarEntry<T>>();
  for (const e of entries) {
    const cur = latest.get(e.record.workId);
    if (!cur || e.date >= cur.date) latest.set(e.record.workId, e);
  }
  const rows: { item: T; rating: number; date: IsoDate }[] = [];
  for (const [workId, e] of latest) {
    const rating = ratingOf(workId);
    if (rating != null) rows.push({ item: e.record, rating, date: e.date });
  }
  rows.sort(
    (a, b) =>
      b.rating - a.rating ||
      (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) ||
      a.item.title.localeCompare(b.item.title, 'ko'),
  );
  return rows.slice(0, limit).map(({ item, rating }) => ({ item, rating }));
}

// ───────────────────────── '읽는 중 기간 막대' (설정) ─────────────────────────

/**
 * 막대가 그 기간 안에서 지나가는 날짜 → 종류들. 시작일이 기간보다 앞이어도 오늘까지 이어지면 표시.
 * 예정·완료·삭제는 막대 없음 (progressBar 규칙).
 */
export function progressCoverage<T extends CalendarSource & Typed>(
  records: readonly T[],
  from: IsoDate,
  to: IsoDate,
  today: IsoDate,
): Map<IsoDate, WorkType[]> {
  const out = new Map<IsoDate, WorkType[]>();
  for (const r of records) {
    const bar = progressBar(r, today);
    if (!bar) continue;
    const start = bar.from > from ? bar.from : from;
    const end = bar.to < to ? bar.to : to;
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const list = out.get(d);
      if (!list) out.set(d, [r.type]);
      else if (!list.includes(r.type)) list.push(r.type);
    }
  }
  return out;
}

// ───────────────────────── 화면용 회차 한 칸 ─────────────────────────

/** v_calendar_entries 한 행 + 작품 정보 — 캘린더 칸·기간 목록·Top 5 */
export type CalendarItem = CalendarSource & {
  recordId: string;
  workId: string;
  type: WorkType;
  round: number;
  /** 그 회차의 평점 (결정 #8: 캘린더·기간 목록은 회차 평점) */
  rating: number | null;
  title: string;
  creators: string[];
  coverUrl: string | null;
  coverCacheKey?: string;
  palette: string[] | null;
};

// ───────────────────────── 웹 W2 · W17 머리 ─────────────────────────

/** W2 요약 칩 — 영화 N편 · 책 N권 · 기록한 날 · 평균 평점(그 기간 회차 평점, 없으면 null) */
export type PeriodSummary = {
  movie: number;
  book: number;
  days: number;
  avgRating: number | null;
};

export function periodSummary<T extends Typed & { rating: number | null }>(
  entries: readonly CalendarEntry<T>[],
): PeriodSummary {
  const counts = countByType(entries.map((e) => e.record));
  const rated = entries.map((e) => e.record.rating).filter((r): r is number => r !== null);
  const avg = rated.length ? rated.reduce((s, r) => s + r, 0) / rated.length : null;
  return {
    ...counts,
    days: recordedDayCount(entries),
    // 소수 첫째 자리까지 (반올림)
    avgRating: avg === null ? null : Math.round(avg * 10) / 10,
  };
}

/**
 * 기간(from~to)이 정확히 주(일~토) / 달 / 해 하나와 같으면 그 기간, 아니면 null.
 * W17 리스트는 필터 기간이 머리의 기간이라, 필터에서 "최근 3개월"처럼 고르면 머리는 이동 화살표 없이 표시.
 */
export function matchPeriod(from: IsoDate | null, to: IsoDate | null): Period | null {
  if (!from || !to) return null;
  for (const view of ['week', 'month', 'year'] as const) {
    const p = periodOf(view, from);
    if (p.from === from && p.to === to) return p;
  }
  return null;
}
