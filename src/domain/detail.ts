/**
 * 04 작품 상세 · 05 상태 변경에 쓰는 표시 규칙 — SCREENS 04, 05
 */
import type { DefaultDate } from './settings';
import { DATE_FIELD, statusLabel } from './status';
import type { IsoDate, RecordDates, RecordStatus, WorkType } from './types';

/** "2026.12.01" */
export function formatDotDate(d: IsoDate): string {
  return d.replaceAll('-', '.');
}

/** "12월 1일" */
export function formatMonthDay(d: IsoDate): string {
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
}

export type EditionInfo = {
  id: string;
  publisher: string | null;
  publishedDate: IsoDate | null;
  editionLabel: string | null;
};

/** 판본 하나를 짧게: "민음사 2009", "리커버 2019" */
export function editionShortLabel(e: EditionInfo): string {
  const name = e.editionLabel ?? e.publisher ?? '판본';
  const year = e.publishedDate?.slice(0, 4);
  return year ? `${name} ${year}` : name;
}

/**
 * 회차마다 판본이 다를 때만 "민음사 2009 · 리커버 2019" (회차 순, 중복 제외).
 * 판본이 하나뿐이거나 판본 정보가 없으면 null.
 */
export function editionLine(
  rounds: readonly { round: number; editionId: string | null }[],
  editions: readonly EditionInfo[],
): string | null {
  const byId = new Map(editions.map((e) => [e.id, e]));
  const seen: string[] = [];
  for (const r of [...rounds].sort((a, b) => a.round - b.round)) {
    if (r.editionId && byId.has(r.editionId) && !seen.includes(r.editionId)) seen.push(r.editionId);
  }
  if (seen.length < 2) return null;
  return seen.map((id) => editionShortLabel(byId.get(id)!)).join(' · ');
}

export type TimelineEntry = { status: RecordStatus; label: string; date: IsoDate };

/** 상태별 날짜 타임라인 — 날짜가 있는 것만, 예정 → 진행 중 → 완료 순 */
export function statusTimeline(type: WorkType, record: RecordDates): TimelineEntry[] {
  return (['planned', 'in_progress', 'done'] as const)
    .map((s) => ({ status: s, label: statusLabel(type, s), date: record[DATE_FIELD[s]] }))
    .filter((e): e is TimelineEntry => e.date !== null);
}

export type DateChoice = 'today' | 'pick' | 'none';

/**
 * 상태 시트의 날짜 기본값. 고른 상태에 이미 날짜가 있으면 그 날짜(수정),
 * 없으면 설정의 기본 날짜 — 오늘(PLANNING §2.1 기본값) 또는 날짜 없음 (18 설정).
 */
export function defaultDateChoice(
  record: RecordDates | null,
  status: RecordStatus,
  today: IsoDate,
  fallback: DefaultDate = 'today',
): { choice: DateChoice; date: IsoDate } {
  const existing = record?.[DATE_FIELD[status]] ?? null;
  if (existing && existing !== today) return { choice: 'pick', date: existing };
  if (existing) return { choice: 'today', date: today };
  return { choice: fallback, date: today };
}

export function resolveDate(choice: DateChoice, picked: IsoDate, today: IsoDate): IsoDate | null {
  return choice === 'today' ? today : choice === 'pick' ? picked : null;
}

/**
 * 회차 기간 한 줄 (W3 회차 카드 · W12 지난 회차 목록).
 * 시작~완료 → "2026.03.01 ~ 03.10"(같은 해면 뒤쪽 연도 생략), 진행 중 → "2026.03.01 ~",
 * 그 밖에는 현재 상태 날짜 하나, 날짜가 하나도 없으면 null.
 */
export function roundPeriod(record: RecordDates & { status: RecordStatus }): string | null {
  const { startedDate: s, finishedDate: f } = record;
  if (record.status === 'done' && s && f && s <= f) {
    const end = s.slice(0, 4) === f.slice(0, 4) ? formatDotDate(f).slice(5) : formatDotDate(f);
    return `${formatDotDate(s)} ~ ${end}`;
  }
  if (record.status === 'in_progress' && s) return `${formatDotDate(s)} ~`;
  const current = record[DATE_FIELD[record.status]];
  return current ? formatDotDate(current) : null;
}
