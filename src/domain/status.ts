/**
 * 상태 전이·날짜 규칙 — PLANNING §2.1, §2.3 / SCREENS 05, 05-1
 */
import { diffDays } from './date';
import type { IsoDate, RecordDates, RecordState, RecordStatus, WorkType } from './types';

export const STATUS_LABELS: Record<WorkType, Record<RecordStatus, string>> = {
  movie: { planned: '볼 예정', in_progress: '보는 중', done: '봄' },
  book: { planned: '읽을 예정', in_progress: '읽는 중', done: '읽음' },
};

/** "다시 보기" / "다시 읽기" */
export const REWATCH_LABEL: Record<WorkType, string> = { movie: '다시 보기', book: '다시 읽기' };

/** 아직 기록 없는 작품에서 바로 고르는 첫 상태 — 기본 상태(진한 버튼) 먼저 (SCREENS W10 · W12) */
export const START_ACTIONS: Record<WorkType, { status: RecordStatus; label: string }[]> = {
  book: [
    { status: 'in_progress', label: '읽는 중' },
    { status: 'done', label: '+ 읽음' },
    { status: 'planned', label: '+ 읽을 예정' },
  ],
  movie: [
    { status: 'done', label: '봤어요' },
    { status: 'planned', label: '+ 볼 예정' },
  ],
};

export function statusLabel(type: WorkType, status: RecordStatus): string {
  return STATUS_LABELS[type][status];
}

/** 상태마다 따로 보관하는 날짜 필드 */
export const DATE_FIELD: Record<RecordStatus, keyof RecordDates> = {
  planned: 'plannedDate',
  in_progress: 'startedDate',
  done: 'finishedDate',
};

/** 현재 상태의 날짜 (캘린더에 쓰이는 값의 원천) */
export function currentStatusDate(record: RecordDates & { status: RecordStatus }): IsoDate | null {
  return record[DATE_FIELD[record.status]];
}

/** 리뷰는 완료 회차에만 (§4.8) */
export function canWriteReview(status: RecordStatus): boolean {
  return status === 'done';
}

/**
 * 리뷰 표시 변화 — 완료에서 벗어나면 숨김, 다시 완료가 되면 복원 (§2.1).
 * DB 트리거도 같은 규칙을 가짐.
 */
export type ReviewVisibilityChange = 'hide' | 'restore' | 'none';

export function reviewVisibilityChange(
  from: RecordStatus,
  to: RecordStatus,
): ReviewVisibilityChange {
  if (from === 'done' && to !== 'done') return 'hide';
  if (from !== 'done' && to === 'done') return 'restore';
  return 'none';
}

export type StatusChange = {
  to: RecordStatus;
  /** 고른 상태의 날짜. null = "날짜 없음" */
  date: IsoDate | null;
};

/**
 * 같은 회차 안에서 상태를 바꿈 — 회차는 늘지 않는다 (§2.3).
 * 이전 상태 날짜는 데이터로 보존하고, 고른 상태의 날짜만 덮어씀.
 * 세 상태 사이 어느 방향이든 바꿀 수 있음(예정→완료 직행, 완료→진행 중 되돌리기 포함).
 */
export function applyStatusChange<T extends RecordState>(
  record: T,
  change: StatusChange,
): { record: T; review: ReviewVisibilityChange } {
  const field = DATE_FIELD[change.to];
  const next = { ...record, status: change.to, [field]: change.date };
  return { record: next, review: reviewVisibilityChange(record.status, change.to) };
}

/** 시트 상단 문구: "3회차 · 읽는 중 → 읽음" */
export function transitionTitle(
  type: WorkType,
  round: number,
  from: RecordStatus,
  to: RecordStatus,
): string {
  const head = `${round}회차`;
  if (from === to) return `${head} · ${statusLabel(type, from)}`;
  return `${head} · ${statusLabel(type, from)} → ${statusLabel(type, to)}`;
}

/** 상태 시트 미니 달력에 옅게 보여 줄 "다른 상태"의 날짜들 */
export function otherStatusDates(
  record: RecordDates,
  target: RecordStatus,
): { status: RecordStatus; date: IsoDate }[] {
  return (Object.keys(DATE_FIELD) as RecordStatus[])
    .filter((s) => s !== target)
    .map((s) => ({ status: s, date: record[DATE_FIELD[s]] }))
    .filter((x): x is { status: RecordStatus; date: IsoDate } => x.date !== null);
}

/**
 * 완독·관람 기간 (시작일과 완료일을 모두 포함한 일수).
 * 같은 날 시작·완료 = 1일. 둘 중 하나라도 없거나 순서가 뒤집혀 있으면 null.
 */
export function durationDays(record: RecordDates): number | null {
  const { startedDate, finishedDate } = record;
  if (!startedDate || !finishedDate) return null;
  const d = diffDays(startedDate, finishedDate);
  return d < 0 ? null : d + 1;
}

/** 새 회차에 고를 수 있는 상태 — 예정은 없음 (IMPLEMENTATION §1 #2) */
export type NewRoundStatus = Extract<RecordStatus, 'in_progress' | 'done'>;
export const NEW_ROUND_DEFAULT_STATUS: NewRoundStatus = 'in_progress';

export type NewRoundInput = {
  id: string;
  workId: string;
  status: NewRoundStatus;
  date: IsoDate | null;
  /** 책: 지난번과 같은 판본이면 이전 회차 editionId를 넘김 */
  editionId: string | null;
};

/** 기존 회차들 다음 번호로 새 회차를 만듦 (삭제된 회차 번호도 재사용하지 않음 — DB unique 제약) */
export function nextRoundNumber(rounds: readonly Pick<RecordState, 'round'>[]): number {
  return rounds.reduce((max, r) => Math.max(max, r.round), 0) + 1;
}

export function createRound(
  existing: readonly Pick<RecordState, 'round'>[],
  input: NewRoundInput,
): RecordState {
  const base: RecordState = {
    id: input.id,
    workId: input.workId,
    round: nextRoundNumber(existing),
    status: input.status,
    plannedDate: null,
    startedDate: null,
    finishedDate: null,
    rating: null,
    editionId: input.editionId,
  };
  return { ...base, [DATE_FIELD[input.status]]: input.date };
}

/** 첫 등록(검색 → 05 시트) — 예정/진행 중/완료 모두 가능 */
export function createFirstRecord(input: {
  id: string;
  workId: string;
  status: RecordStatus;
  date: IsoDate | null;
  editionId: string | null;
}): RecordState {
  return {
    id: input.id,
    workId: input.workId,
    round: 1,
    status: input.status,
    plannedDate: null,
    startedDate: null,
    finishedDate: null,
    rating: null,
    editionId: input.editionId,
    [DATE_FIELD[input.status]]: input.date,
  };
}

/** 살아 있는 회차 중 최신(가장 큰 회차 번호) */
export function latestRound<T extends Pick<RecordState, 'round' | 'deletedAt'>>(
  records: readonly T[],
): T | null {
  let best: T | null = null;
  for (const r of records) {
    if (r.deletedAt) continue;
    if (!best || r.round > best.round) best = r;
  }
  return best;
}

// ───────────────────────── W11 웹 상태 모달 (IMPLEMENTATION §1 #1) ─────────────────────────

const FLOW: readonly RecordStatus[] = ['planned', 'in_progress', 'done'];

/**
 * "이전 상태 날짜 고치기"에 보여 줄 상태 — 고른 상태보다 앞 단계(예정 → 진행 중 → 완료)는 모두,
 * 뒤 단계는 날짜가 남아 있는 것만 (완료 → 진행 중으로 되돌려도 완료일은 보존되므로 고칠 수 있게).
 */
export function editableOtherStatuses(record: RecordDates, target: RecordStatus): RecordStatus[] {
  const at = FLOW.indexOf(target);
  return FLOW.filter((s, i) => s !== target && (i < at || record[DATE_FIELD[s]] !== null));
}

/** 날짜 순서가 예정 ≤ 시작 ≤ 완료 가 아니면 false (빈 날짜는 건너뜀). 저장은 막지 않고 안내만 */
export function datesInOrder(dates: RecordDates): boolean {
  const seq = [dates.plannedDate, dates.startedDate, dates.finishedDate].filter(
    (d): d is IsoDate => d !== null,
  );
  return seq.every((d, i) => i === 0 || seq[i - 1] <= d);
}

export type RecordEdit = {
  status: RecordStatus;
  /** 고른 상태의 날짜 (null = 날짜 없음) */
  date: IsoDate | null;
  /** 고친 다른 상태 날짜 — 넣은 것만 바뀜 */
  otherDates?: Partial<Record<RecordStatus, IsoDate | null>>;
  /** 회차 평점 — 완료일 때만 반영 (완료가 아니면 기존 평점 유지) */
  rating?: number | null;
};

export type RecordPatch = RecordDates & { status: RecordStatus; rating?: number | null };

/**
 * W11 한 번에 저장할 값. 같은 회차 안의 수정이라 회차는 늘지 않음 (§2.3).
 * 고른 상태의 날짜가 다른 상태 날짜 수정보다 우선.
 */
export function recordEditPatch(record: RecordDates, edit: RecordEdit): RecordPatch {
  const dates: RecordDates = {
    plannedDate: record.plannedDate,
    startedDate: record.startedDate,
    finishedDate: record.finishedDate,
  };
  for (const s of FLOW) {
    const v = edit.otherDates?.[s];
    if (s !== edit.status && v !== undefined) dates[DATE_FIELD[s]] = v;
  }
  dates[DATE_FIELD[edit.status]] = edit.date;
  const patch: RecordPatch = { status: edit.status, ...dates };
  if (edit.status === 'done' && edit.rating !== undefined) patch.rating = edit.rating;
  return patch;
}
