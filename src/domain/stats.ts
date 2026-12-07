/**
 * 09 기본 통계 (MVP: 숫자만) — PLANNING §4.10 · SCREENS 09.
 * 기간(주/월/년/전체) × 범위(전체/영화/책)별 완료 수와 이전 기간 대비.
 * 회차별 집계(§2.3): 같은 작품을 두 번 끝내면 2. 날짜 없는 완료는 '전체'에만 들어감(§2.1).
 * 주·월·년 경계는 07 캘린더와 같은 함수(periodOf · shiftPeriod)를 씀.
 */
import { periodOf, shiftPeriod, type CalendarView, type Period, type TypeFilter } from './calendar';
import type { IsoDate, RecordStatus, WorkType } from './types';

export type StatsPeriodKind = CalendarView | 'all';

/** 완료 수를 셀 회차 하나 — 삭제된 회차는 저장소에서 이미 뺌 */
export type DoneRound = { type: WorkType; finishedDate: IsoDate | null };

export type StatsPeriod = Period | { view: 'all' };

export function statsPeriodOf(kind: StatsPeriodKind, anchor: IsoDate): StatsPeriod {
  return kind === 'all' ? { view: 'all' } : periodOf(kind, anchor);
}

/** 이전·다음 기간. 전체는 이동 없음 */
export function shiftStatsPeriod(period: StatsPeriod, delta: number): StatsPeriod {
  return period.view === 'all' ? period : shiftPeriod(period, delta);
}

/** 앞으로는 오늘이 든 기간까지만 갈 수 있음 */
export function canGoNext(period: StatsPeriod, today: IsoDate): boolean {
  return period.view !== 'all' && period.to < today;
}

export type DoneCounts = Record<WorkType, number> & { total: number };

/** 그 기간(전체면 날짜 없는 것까지)의 완료 회차 수 */
export function doneCounts(rounds: readonly DoneRound[], period: StatsPeriod): DoneCounts {
  const out = { movie: 0, book: 0, total: 0 };
  for (const r of rounds) {
    if (period.view !== 'all') {
      if (!r.finishedDate || r.finishedDate < period.from || r.finishedDate > period.to) continue;
    }
    out[r.type] += 1;
    out.total += 1;
  }
  return out;
}

/** 범위에 맞는 숫자 — 전체면 영화+책 */
export function countFor(counts: DoneCounts, scope: TypeFilter): number {
  return scope === 'all' ? counts.total : counts[scope];
}

/** "지난주" / "지난달" / "작년" — 전체는 비교 없음 */
export function previousLabel(kind: CalendarView): string {
  return { week: '지난주', month: '지난달', year: '작년' }[kind];
}

export type Comparison = { delta: number; text: string };

/**
 * 이전 기간 대비 — "지난달보다 2편 많아요" / "지난달보다 1권 적어요" / "지난달과 같아요".
 * 둘 다 0이면 비교하지 않음(null). unit 은 "편"·"권"·"개".
 */
export function compareCounts(
  current: number,
  previous: number,
  kind: CalendarView,
  unit: string,
): Comparison | null {
  if (current === 0 && previous === 0) return null;
  const label = previousLabel(kind);
  const delta = current - previous;
  if (delta === 0) return { delta, text: `${label}과 같아요` };
  const more = delta > 0;
  return { delta, text: `${label}보다 ${Math.abs(delta)}${unit} ${more ? '많아요' : '적어요'}` };
}

/** 범위별 단위 — 영화 편, 책 권, 섞이면 개 */
export function unitFor(scope: TypeFilter): string {
  return scope === 'movie' ? '편' : scope === 'book' ? '권' : '개';
}

/** 첫 기록부터 오늘까지 — "7년 3개월" (한 달이 안 되면 빈 문자열) */
export function recordSpan(firstDate: IsoDate, today: IsoDate): string {
  const [fy, fm, fd] = firstDate.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  let months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
  if (months < 0) months = 0;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y}년` : '', m ? `${m}개월` : ''].filter(Boolean).join(' ');
}

/** 09-1 기간 자리 — "2019.08 첫 기록부터 · 7년 3개월" (한 달이 안 되면 기간 생략) */
export function allPeriodLabel(firstDate: IsoDate | null, today: IsoDate): string {
  if (!firstDate) return '전체 기간';
  const head = `${firstDate.slice(0, 4)}.${firstDate.slice(5, 7)} 첫 기록부터`;
  const span = recordSpan(firstDate, today);
  return span ? `${head} · ${span}` : head;
}

/** 날짜 있는 완료 중 가장 이른 날 — 09-1 "첫 기록부터" */
export function firstDoneDate(rounds: readonly DoneRound[]): IsoDate | null {
  let first: IsoDate | null = null;
  for (const r of rounds)
    if (r.finishedDate && (!first || r.finishedDate < first)) first = r.finishedDate;
  return first;
}

// ───────────────────────── 02 홈 ─────────────────────────

/** 홈 '지금 읽는 중 · 보는 중' 카드 — 진행 중 작품, 최근 시작한 것부터 (날짜 없는 건 뒤로) */
export function inProgressFirst<
  T extends { status: RecordStatus; statusDate: IsoDate | null; title: string },
>(items: readonly T[]): T[] {
  return items
    .filter((i) => i.status === 'in_progress')
    .sort((a, b) => {
      if (a.statusDate !== b.statusDate) {
        if (!a.statusDate) return 1;
        if (!b.statusDate) return -1;
        return a.statusDate < b.statusDate ? 1 : -1;
      }
      return a.title.localeCompare(b.title, 'ko');
    });
}

/** "12일째" — 시작일 포함. 시작일이 없거나 미래면 null */
export function dayCountLabel(startedDate: IsoDate | null, today: IsoDate): string | null {
  if (!startedDate || startedDate > today) return null;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startedDate}T00:00:00Z`);
  return `${Math.round(ms / 86_400_000) + 1}일째`;
}

/**
 * 오늘의 문장 — 같은 날에는 같은 카드(앱을 다시 열어도 그대로), 날이 바뀌면 다른 카드.
 * 날짜 문자열 해시로 고름 (외부 상태 없이 재현 가능).
 */
export function dailyIndex(today: IsoDate, count: number): number {
  if (count <= 0) return -1;
  let h = 2166136261;
  for (let i = 0; i < today.length; i++) {
    h ^= today.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % count;
}

/** 탭 → 다른 문장: 지금 것과 다른 인덱스 하나 (카드가 1개면 그대로) */
export function nextRandomIndex(current: number, count: number, random = Math.random): number {
  if (count <= 1) return Math.max(0, Math.min(current, count - 1));
  const r = Math.floor(random() * (count - 1));
  return r >= current ? r + 1 : r;
}

// ───────────────────────── 10 · 11 서재 그리드 ─────────────────────────

/** 서재 칸 회차 배지 — 두 번 이상 본·읽은 작품만 "2회차" (살아 있는 회차 수 기준) */
export function roundBadge(roundCount: number): string | null {
  return roundCount >= 2 ? `${roundCount}회차` : null;
}

/** 서재 순서 — 최근에 기록을 바꾼 작품부터 (정렬 메뉴는 Phase 2 포스터 벽·책장에서) */
export function libraryOrder<T extends { lastActivityAt: string; title: string }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      (a.lastActivityAt < b.lastActivityAt ? 1 : a.lastActivityAt > b.lastActivityAt ? -1 : 0) ||
      a.title.localeCompare(b.title, 'ko'),
  );
}
