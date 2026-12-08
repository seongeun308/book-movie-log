/**
 * 보존 기간 · 파기 규칙 — 개인정보 처리방침 "보유 기간 · 파기" 절과 같은 값.
 * DB 마이그레이션 20261221000000_retention.sql 의 public.retention_days() 가 같은 숫자를 씀
 * (retention.test.ts 가 두 곳이 같은지 확인) — 한쪽을 바꾸면 다른 쪽도.
 *
 * 소프트 삭제(deleted_at) 행은 오프라인 동기화의 "묘비"(다른 기기에 삭제를 알리는 표시)라
 * 바로 지우지 못함. 서버가 받은 지(server_updated_at) 90일 뒤 영구 삭제하고, 그보다 오래 받지 못한 기기는
 * 로컬 DB 를 서버 기준으로 다시 받음(전체 재동기화). 기기 시계가 틀릴 수 있어 기기 쪽 기준은 30일 앞당김.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** 소프트 삭제 행을 서버에서 영구 삭제하기까지 (server_updated_at 기준, 서버 시계) */
export const SOFT_DELETE_RETENTION_DAYS = 90;
/** 기기 시계가 서버와 이만큼 어긋나도 규칙이 깨지지 않게 둔 여유 */
export const CLOCK_SKEW_MARGIN_DAYS = 30;
/**
 * 기기 기준 — 마지막으로 받은 지 이보다 오래면 전체 재동기화, 로컬 묘비도 이보다 오래면 지움.
 * 서버 영구 삭제(90일)보다 반드시 앞서야 함: 기기가 아직 가진 묘비를 서버가 먼저 지우면
 * 목표 되살리기 같은 수정이 사라진 행을 겨냥하게 됨.
 */
export const DEVICE_SYNC_HORIZON_DAYS = SOFT_DELETE_RETENTION_DAYS - CLOCK_SKEW_MARGIN_DAYS;
/** 영구 삭제한 행 id 기록(purged_rows)을 두는 기간 — 응답을 못 받은 오래된 insert 가 되살리지 않게 */
export const PURGE_LOG_RETENTION_DAYS = 365;
/** 로그인 감사 기록(auth.audit_log_entries) */
export const AUTH_AUDIT_LOG_RETENTION_DAYS = 90;
/** 글자 인식 사용자별 하루 사용량(ocr_usage_daily) — 오늘 한도만 보므로 오늘 · 어제(시간대 경계)만 */
export const OCR_USAGE_DAILY_KEEP_DAYS = 2;

/** DB public.retention_days(kind) 와 같은 표 */
export const RETENTION_DAYS = {
  soft_delete: SOFT_DELETE_RETENTION_DAYS,
  purge_log: PURGE_LOG_RETENTION_DAYS,
  auth_audit_log: AUTH_AUDIT_LOG_RETENTION_DAYS,
  ocr_usage_daily: OCR_USAGE_DAILY_KEEP_DAYS,
} as const;

const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);

// ───────────────────────── 서버 (DB purge_expired 와 같은 판단) ─────────────────────────

/** 서버에서 영구 삭제할 행인지 — 삭제 표시가 있고, 서버가 마지막으로 받은 지 90일이 지남 */
export function isServerPurgeable(
  row: { deleted_at: string | null; server_updated_at: string },
  now: Date,
): boolean {
  if (!row.deleted_at) return false;
  const t = ms(row.server_updated_at);
  return !Number.isNaN(t) && t < now.getTime() - SOFT_DELETE_RETENTION_DAYS * DAY_MS;
}

// ───────────────────────── 기기 ─────────────────────────

/**
 * 이번 받기를 전체 재동기화로 할지.
 * - 처음(cursor 없음)은 원래 전부 받으므로 false
 * - 마지막으로 받은 시각을 모름(이 규칙 전 버전에서 받은 기기) → 한 번 전체
 * - 마지막으로 받은 지 60일(기기 시계)이 넘음 → 그 사이 서버가 묘비를 지웠을 수 있음
 */
export function needsFullResync(
  cursor: string | null,
  lastPulledAt: string | null,
  now: Date,
): boolean {
  if (!cursor) return false;
  const t = ms(lastPulledAt);
  if (Number.isNaN(t)) return true;
  return now.getTime() - t > DEVICE_SYNC_HORIZON_DAYS * DAY_MS;
}

/** 전체 재동기화 뒤 로컬에서 지울 id — 서버에 없고, 올리지 못한 변경도 없는 행 */
export function rowsMissingOnServer(
  localIds: readonly string[],
  serverIds: ReadonlySet<string>,
  pendingIds: ReadonlySet<string>,
): string[] {
  return localIds.filter((id) => !serverIds.has(id) && !pendingIds.has(id));
}

type LocalTombstoneRow = {
  id: string;
  deleted_at?: string | null;
  server_updated_at?: string | null;
  record_id?: string | null;
};

/**
 * 로컬에서 지울 오래된 묘비 — 서버보다 먼저(60일, 기기 시계) 지워 서버가 지운 행을 기기가 붙들고 있지 않게.
 * 서버 시각(server_updated_at)이 없는 행은 아직 서버에 닿지 않은 것이라 남김.
 */
export function expiredLocalTombstones(rows: readonly LocalTombstoneRow[], now: Date): string[] {
  const cutoff = now.getTime() - DEVICE_SYNC_HORIZON_DAYS * DAY_MS;
  return rows
    .filter((r) => {
      if (!r.deleted_at) return false;
      const t = ms(r.server_updated_at);
      return !Number.isNaN(t) && t < cutoff;
    })
    .map((r) => r.id);
}

/** 지운 회차에 달린 리뷰 — 서버는 회차를 영구 삭제할 때 리뷰도 함께 지움(on delete cascade) */
export function reviewsOfRecords(
  reviews: readonly LocalTombstoneRow[],
  recordIds: ReadonlySet<string>,
): string[] {
  return reviews.filter((r) => r.record_id && recordIds.has(r.record_id)).map((r) => r.id);
}

/**
 * 고치려던 행이 서버에 없음(영구 삭제됨) — 큐 항목을 어떻게 할지.
 * 목표만 되살리기(deleted_at: null)가 있어 새 id 로 다시 만들고, 나머지는 지워진 쪽을 따름.
 */
export function goneUpdateAction(
  table: string,
  patch: Record<string, unknown>,
  local: { deleted_at?: string | null } | null,
): 'reinsert' | 'drop' {
  if (table !== 'goals' || !local || local.deleted_at) return 'drop';
  return 'deleted_at' in patch && patch.deleted_at === null ? 'reinsert' : 'drop';
}
