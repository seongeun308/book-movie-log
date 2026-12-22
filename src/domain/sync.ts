/**
 * 오프라인 · 동기화 규칙 — IMPLEMENTATION §5-1, SCREENS 26, PLANNING §9 (충돌 시 최근 수정 우선)
 *
 * - 기기에서 고친 것은 로컬 DB 에 바로 쓰고 쓰기 큐(outbox)에 쌓음. 연결되면 순서대로 올림.
 * - 병합: 행 단위 최근 수정 우선(LWW). 올릴 때는 바뀐 필드만 보내고, 서버 행의 updated_at 이
 *   보낸 수정 시각보다 늦으면(다른 기기가 더 나중에 고침) 반영하지 않음 — DB `set_sync_times` 와 짝.
 * - 받기: 테이블별 server_updated_at 커서 증분. 커밋이 늦게 된 행을 놓치지 않도록 커서를 조금 겹쳐 받음.
 * - 큐에 남은(아직 못 올린) 행은 받아 온 값으로 덮어쓰지 않음 — 올린 뒤 다음 받기에서 서버 값으로 맞춰짐.
 *
 * 서버 뷰 v_work_summary · v_calendar_entries 와 같은 결과를 로컬에서 계산하는 함수도 여기 둠.
 * DB 행 모양(snake_case)을 그대로 다룸 — repositories 의 기존 변환 함수를 그대로 쓰기 위해.
 */
import { calendarDate } from './calendar';
import type { IsoDate, RecordStatus, WorkType } from './types';

/** 기기에서 고칠 수 있는(큐로 올리는) 사용자 테이블 */
export type PushTable = 'records' | 'reviews' | 'quote_cards' | 'goals' | 'favorites';

/** 받아 오는 테이블 — 사용자 데이터(본인 것) */
export const PULL_USER_TABLES = [
  'records',
  'reviews',
  'quote_cards',
  'goals',
  'user_cover_overrides',
  'profiles',
  'favorites',
] as const;
export type PullUserTable = (typeof PULL_USER_TABLES)[number];

/**
 * 동기화가 나온 뒤에 더해진 테이블 — 두 가지를 따로 챙김.
 * - 서버에 아직 없으면(마이그레이션 전) 건너뜀: 이 테이블 때문에 나머지 동기화가 멈추지 않게
 * - 이 기기가 처음 받을 때는 커서와 상관없이 전부: 앱을 올리기 전에 웹 · 다른 기기에서 만든 행을 놓치지 않게
 */
export const ADDED_TABLES: readonly PullUserTable[] = ['favorites'];

/** 테이블이 서버에 없다는 오류 (PostgREST 스키마 캐시 · Postgres) */
export function isMissingTable(e: { code?: string | null } | null | undefined): boolean {
  return e?.code === 'PGRST205' || e?.code === '42P01';
}

/** 이 테이블을 받을 기준 시각 — 더해진 테이블을 처음 받으면 전부(null) */
export function tableSince(
  table: PullUserTable,
  since: string | null,
  pulledBefore: boolean,
): string | null {
  return ADDED_TABLES.includes(table) && !pulledBefore ? null : since;
}

/** 로컬 DB 에 두는 테이블 — 사용자 데이터 + 공유 캐시(읽기 전용) */
export type LocalTable = PullUserTable | 'works' | 'editions';

/** 테이블의 기본 키 컬럼 */
export function primaryKey(table: LocalTable): string {
  return table === 'profiles' ? 'user_id' : 'id';
}

export type OutboxOp = {
  seq: number;
  table: PushTable;
  rowId: string;
  kind: 'insert' | 'update';
  /** 보낼 필드(바뀐 것만). insert 면 행 전체 */
  patch: Record<string, unknown>;
  /** 기기에서 고친 시각(ISO). 서버 LWW 기준 */
  updatedAt: string;
  /** 동기화 대기 배지용 */
  workId: string | null;
  attempts: number;
};

// ───────────────────────── 올리기 오류 분류 ─────────────────────────

export type PushError = {
  /** Postgres / PostgREST 오류 코드 */
  code?: string | null;
  message?: string | null;
  details?: string | null;
  /** HTTP 상태 (0 = 응답 없음) */
  status?: number | null;
};

export type PushOutcome =
  /** 서버에 닿지 못함 — 연결 끊김으로 보고 나중에 */
  | 'offline'
  /** 잠깐 실패(5xx · 401 토큰 갱신 · 429) — 기다렸다 다시 */
  | 'retry'
  /** 같은 작품 같은 회차 번호가 이미 있음 — 다음 번호로 다시 매김 */
  | 'round_conflict'
  /** 같은 해·종류·달 목표가 이미 있음 — 서버 행에 합침 */
  | 'goal_conflict'
  /** 같은 작품을 다른 기기에서 이미 찜함(푼 행 포함) — 서버 행에 합침 */
  | 'favorite_conflict'
  /** 같은 id 가 이미 있음 — 앞서 올린 요청이 응답만 못 받은 것 */
  | 'already_exists'
  /** 서버 규칙이 거절(리뷰는 완료 회차만 등) — 버리고 서버 값으로 되돌림 */
  | 'rejected';

const NETWORK_MESSAGE =
  /network request failed|failed to fetch|fetch failed|load failed|networkerror|timed? ?out|aborted/i;

export function classifyPushError(e: PushError): PushOutcome {
  const code = e.code ?? '';
  const text = `${e.message ?? ''} ${e.details ?? ''}`;
  if (!code && (e.status === 0 || e.status == null || NETWORK_MESSAGE.test(text))) return 'offline';
  if (code === '23505') {
    if (/_pkey/.test(text)) return 'already_exists';
    if (/records_user_id_work_id_round_key/.test(text)) return 'round_conflict';
    // 같은 해·종류·달(올해 목표는 달 없음) — 20261225 이전 이름도 받음
    if (/goals_user_id_year_type(_month)?_key/.test(text)) return 'goal_conflict';
    if (/favorites_user_id_work_id_key/.test(text)) return 'favorite_conflict';
    return 'rejected';
  }
  const status = e.status ?? 0;
  if (status === 401 || status === 408 || status === 429 || status >= 500) return 'retry';
  if (code === 'PGRST301' || code === 'PGRST303') return 'retry'; // JWT 만료
  return 'rejected';
}

/** 다시 시도 간격 — 2초부터 두 배씩, 최대 1분 */
export function retryDelayMs(attempt: number): number {
  return Math.min(60_000, 2_000 * 2 ** Math.max(0, attempt));
}

// ───────────────────────── 받기 커서 ─────────────────────────

/** 커밋이 늦게 된 행을 놓치지 않게 겹쳐 받는 폭 */
export const PULL_OVERLAP_MS = 2 * 60_000;

/** 이번 받기의 기준 시각. 처음이면 null(전부) */
export function pullSince(cursor: string | null, overlapMs = PULL_OVERLAP_MS): string | null {
  if (!cursor) return null;
  const t = Date.parse(cursor);
  if (Number.isNaN(t)) return null;
  return new Date(t - overlapMs).toISOString();
}

/** 받은 행들의 서버 시각 중 가장 늦은 것으로 커서를 옮김 (뒤로 가지 않음) */
export function advanceCursor(
  cursor: string | null,
  seen: readonly (string | null | undefined)[],
): string | null {
  let best = cursor;
  let bestT = cursor ? Date.parse(cursor) : -Infinity;
  for (const s of seen) {
    if (!s) continue;
    const t = Date.parse(s);
    if (!Number.isNaN(t) && t > bestT) {
      bestT = t;
      best = new Date(t).toISOString();
    }
  }
  return best;
}

/** 받아 온 행을 로컬에 쓸지 — 큐에 아직 올리지 못한 변경이 있으면 기기 값을 지킴 */
export function shouldApplyPulled(hasPendingOps: boolean): boolean {
  return !hasPendingOps;
}

// ───────────────────────── 로컬 쓰기 ─────────────────────────

/** 기기에서 고친 행 — 기존 값 + 바뀐 필드 + 수정 시각 */
export function applyLocalPatch<T extends Record<string, unknown>>(
  current: T | null,
  patch: Record<string, unknown>,
  updatedAt: string,
): T {
  return { ...(current ?? {}), ...patch, updated_at: updatedAt } as unknown as T;
}

/** 서버로 보낼 필드 — 서버가 정하는 컬럼과 id(요청에서 따로 지정)는 빼고 수정 시각을 붙임 */
const SERVER_OWNED = new Set(['id', 'user_id', 'server_updated_at', 'hidden']);

export function pushPayload(op: Pick<OutboxOp, 'patch' | 'updatedAt'>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(op.patch)) if (!SERVER_OWNED.has(k)) out[k] = v;
  out.updated_at = op.updatedAt;
  return out;
}

// ───────────────────────── 26 화면 상태 ─────────────────────────

export type SyncState = {
  /** 마지막으로 서버에 닿았는지 */
  online: boolean;
  /** 올리지 못한 변경 수 */
  pending: number;
  syncing: boolean;
  /** 서버가 거절해 버린 변경 수 (이번 실행 동안) */
  rejected: number;
};

/** 상단 고정 배너 문구 — 연결되어 있으면 없음 */
export function offlineBannerText(state: SyncState): string | null {
  if (state.online) return null;
  return state.pending > 0
    ? `오프라인이에요 · 기록 ${state.pending}건은 기기에 저장됐고 연결되면 자동으로 올라가요`
    : '오프라인이에요 · 기록은 기기에 저장되고 연결되면 자동으로 올라가요';
}

/** 다시 연결됐을 때 하단 토스트 — 올릴 것이 있을 때만 */
export function reconnectToastText(wasOnline: boolean, state: SyncState): string | null {
  if (wasOnline || !state.online || state.pending === 0) return null;
  return `${state.pending}건 동기화 중`;
}

// ───────────────────────── 로그아웃 · 계정 전환 ─────────────────────────

/**
 * 사용자별 로컬 DB 파일 이름. 계정마다 파일을 따로 두어, 다른 계정으로 로그인해도
 * 이전 계정의 올리지 못한 변경을 지우지 않음 — 그 계정으로 다시 로그인하면 이어서 올라감.
 */
export function localDbName(userId: string): string {
  if (!/^[0-9A-Za-z-]+$/.test(userId)) throw new Error('잘못된 사용자 id 예요.');
  return `local-${userId.toLowerCase()}.db`;
}

/** 로그아웃 확인 대화상자 — 올리지 못한 변경이 남아 있으면 사라진다고 알림 */
export function signOutConfirm(pending: number): {
  title: string;
  message?: string;
  confirmLabel: string;
} {
  if (pending > 0) {
    return {
      title: `아직 올리지 못한 변경 ${pending}건이 있어요.`,
      message: '로그아웃하면 이 기기에서 사라져요.',
      confirmLabel: '그래도 로그아웃',
    };
  }
  return { title: '로그아웃할까요?', confirmLabel: '로그아웃' };
}

/** 기기 데이터를 지워도 되는지 — 올리지 못한 변경이 있으면 사용자가 확인했을 때만 */
export function canDiscardLocal(pending: number, confirmedLoss: boolean): boolean {
  return pending <= 0 || confirmedLoss;
}

// ───────────────────────── 로컬 뷰 (서버 뷰와 같은 결과) ─────────────────────────

export type RecordRow = {
  id: string;
  work_id: string;
  edition_id: string | null;
  round: number;
  status: RecordStatus;
  planned_date: IsoDate | null;
  started_date: IsoDate | null;
  finished_date: IsoDate | null;
  rating: number | string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ReviewRow = {
  id: string;
  record_id: string;
  hidden: boolean;
  deleted_at: string | null;
};
export type QuoteRow = { id: string; work_id: string; deleted_at: string | null };
export type WorkRow = { id: string; type: WorkType; updated_at: string };

/** v_work_summary 한 행 (작품 정보 조인 전) */
export type WorkSummaryRow = {
  work_id: string;
  type: WorkType;
  latest_record_id: string;
  latest_round: number;
  status: RecordStatus;
  rating: number | null;
  edition_id: string | null;
  planned_date: IsoDate | null;
  started_date: IsoDate | null;
  finished_date: IsoDate | null;
  first_recorded_at: string;
  updated_at: string;
  round_count: number;
  average_rating: number | null;
  review_count: number;
  quote_count: number;
};

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));
const later = (a: string, b: string) => (Date.parse(a) >= Date.parse(b) ? a : b);

/** 사용자별 작품 1행 — 서버 v_work_summary 와 같은 규칙 (최신 회차 = 회차 번호가 가장 큰 살아 있는 회차) */
export function summarizeWorks(
  records: readonly RecordRow[],
  reviews: readonly ReviewRow[],
  quotes: readonly QuoteRow[],
  works: ReadonlyMap<string, WorkRow>,
): WorkSummaryRow[] {
  const alive = records.filter((r) => !r.deleted_at);
  const aliveById = new Map(alive.map((r) => [r.id, r]));
  const byWork = new Map<string, RecordRow[]>();
  for (const r of alive) byWork.set(r.work_id, [...(byWork.get(r.work_id) ?? []), r]);

  const reviewCount = new Map<string, number>();
  for (const rv of reviews) {
    if (rv.deleted_at || rv.hidden) continue;
    const rec = aliveById.get(rv.record_id);
    if (rec) reviewCount.set(rec.work_id, (reviewCount.get(rec.work_id) ?? 0) + 1);
  }
  const quoteCount = new Map<string, number>();
  for (const q of quotes) {
    if (q.deleted_at) continue;
    quoteCount.set(q.work_id, (quoteCount.get(q.work_id) ?? 0) + 1);
  }

  const out: WorkSummaryRow[] = [];
  for (const [workId, rounds] of byWork) {
    const work = works.get(workId);
    if (!work) continue; // 뷰도 works 와 inner join
    const latest = rounds.reduce((a, b) => (b.round > a.round ? b : a));
    const rated = rounds.map((r) => num(r.rating)).filter((v): v is number => v !== null);
    const firstRecordedAt = rounds.reduce(
      (a, r) => (Date.parse(r.created_at) < Date.parse(a) ? r.created_at : a),
      rounds[0].created_at,
    );
    out.push({
      work_id: workId,
      type: work.type,
      latest_record_id: latest.id,
      latest_round: latest.round,
      status: latest.status,
      rating: num(latest.rating),
      edition_id: latest.edition_id,
      planned_date: latest.planned_date,
      started_date: latest.started_date,
      finished_date: latest.finished_date,
      first_recorded_at: firstRecordedAt,
      updated_at: later(latest.updated_at, work.updated_at),
      round_count: rounds.length,
      average_rating: rated.length
        ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10
        : null,
      review_count: reviewCount.get(workId) ?? 0,
      quote_count: quoteCount.get(workId) ?? 0,
    });
  }
  return out.sort((a, b) => (a.work_id < b.work_id ? -1 : a.work_id > b.work_id ? 1 : 0));
}

export type CalendarRow = RecordRow & { display_date: IsoDate };

/**
 * 07 캘린더 — v_calendar_entries + 기간 조건(repositories/calendar 와 같음):
 * 기간 안에 표시될 회차와, 기간 전에 시작해 아직 진행 중인 회차. 날짜·id 순.
 */
export function calendarRows(
  records: readonly RecordRow[],
  from: IsoDate,
  to: IsoDate,
): CalendarRow[] {
  const out: CalendarRow[] = [];
  for (const r of records) {
    const date = calendarDate({
      status: r.status,
      startedDate: r.started_date,
      finishedDate: r.finished_date,
      deletedAt: r.deleted_at,
    });
    if (!date) continue;
    const inRange = date >= from && date <= to;
    const ongoing = r.status === 'in_progress' && date < from;
    if (inRange || ongoing) out.push({ ...r, display_date: date });
  }
  return out.sort((a, b) =>
    a.display_date !== b.display_date
      ? a.display_date < b.display_date
        ? -1
        : 1
      : a.id < b.id
        ? -1
        : a.id > b.id
          ? 1
          : 0,
  );
}
