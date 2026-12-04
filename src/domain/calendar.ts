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
