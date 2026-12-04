/**
 * 도메인 공용 타입 — React·Supabase를 모르는 순수 TS.
 * PLANNING §2 용어 정의를 그대로 옮김.
 */

export type WorkType = 'movie' | 'book';

/** 예정 / 진행 중 / 완료 */
export type RecordStatus = 'planned' | 'in_progress' | 'done';

export const RECORD_STATUSES: readonly RecordStatus[] = ['planned', 'in_progress', 'done'];

/** `YYYY-MM-DD` — 시간대가 끼지 않는 날짜 문자열 (IMPLEMENTATION §2.2) */
export type IsoDate = string;

export type RecordDates = {
  plannedDate: IsoDate | null;
  startedDate: IsoDate | null;
  finishedDate: IsoDate | null;
};

/** 기록 1회차 — 도메인 규칙에 필요한 필드만 */
export type RecordState = RecordDates & {
  id: string;
  workId: string;
  round: number;
  status: RecordStatus;
  /** 0.5~5.0, 0.5 단위 — 회차 평점 */
  rating: number | null;
  editionId: string | null;
  deletedAt?: string | null;
};
