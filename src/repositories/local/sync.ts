import { AppState } from 'react-native';

import { nextRoundNumber } from '@/domain/status';
import {
  ADDED_TABLES,
  advanceCursor,
  canDiscardLocal,
  classifyPushError,
  isMissingTable,
  primaryKey,
  PULL_USER_TABLES,
  pullSince,
  pushPayload,
  retryDelayMs,
  tableSince,
  type LocalTable,
  type OutboxOp,
  type SyncState,
} from '@/domain/sync';
import {
  expiredLocalTombstones,
  goneUpdateAction,
  needsFullResync,
  reviewsOfRecords,
  rowsMissingOnServer,
} from '@/domain/retention';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from '../errors';
import {
  applyPulled,
  deleteRow,
  deleteRows,
  discardLocal,
  getMeta,
  lastUser,
  LOCAL_DB_ENABLED,
  localRowIds,
  outboxSummary,
  peekOutbox,
  pendingRowIds,
  readRow,
  readRows,
  readTombstones,
  removeOutbox,
  retargetOutbox,
  selectUser,
  setMeta,
  updateOutbox,
  writeLocal,
} from './db';

/**
 * 동기화 엔진 — 올리기(큐 순서대로, 최근 수정 우선) → 받기(server_updated_at 커서 증분).
 * 서버는 소프트 삭제 묘비를 90일 뒤 영구 삭제(domain/retention) — 60일 넘게 받지 못한 기기는 전체 재동기화하고,
 * 로컬 묘비도 60일에 먼저 지움. 고치려던 행이 서버에서 사라졌으면 지워진 쪽을 따름(목표 · 찜 되살리기만 새 id 로).
 * 연결 감지는 따로 두지 않고 "서버에 닿았는지"로 판단(Supabase 가 멈춰도 오프라인으로 봄).
 * 실패하면 2초부터 최대 1분 간격으로 다시 시도하고, 앱이 앞으로 나오거나 기기에서 고치면 바로 시도.
 */

const PAGE = 1000;

let state: SyncState = { online: true, pending: 0, syncing: false, rejected: 0 };
let pendingWorkIds = new Set<string>();
const stateListeners = new Set<(s: SyncState) => void>();
const dataListeners = new Set<() => void>();

export function getSyncState(): SyncState {
  return state;
}

export function getPendingWorkIds(): ReadonlySet<string> {
  return pendingWorkIds;
}

export function subscribeSyncState(listener: (s: SyncState) => void): () => void {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

/** 받아 온 값이 로컬에 반영됐을 때 — queries 가 캐시를 새로 읽음 */
export function subscribeDataChanged(listener: () => void): () => void {
  dataListeners.add(listener);
  return () => dataListeners.delete(listener);
}

function setState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  for (const l of stateListeners) l(state);
}

function emitDataChanged() {
  for (const l of dataListeners) l();
}

async function refreshPending() {
  const s = await outboxSummary();
  pendingWorkIds = new Set(s.workIds);
  setState({ pending: s.count });
}

// ───────────────────────── 사용자 ─────────────────────────

/** 기기에 저장된 세션의 사용자 (네트워크 없이). 그 사용자의 로컬 DB 를 고름 */
export async function localUserId(): Promise<string | null> {
  const { data, error } = await getSupabase().auth.getSession();
  // 오프라인에서 토큰이 만료돼 갱신에 실패한 경우 — 로그아웃이 아니므로 마지막 사용자로 계속
  const userId = data.session?.user.id ?? (error ? await lastUser() : null);
  if (userId) await selectUser(userId);
  return userId;
}

// ───────────────────────── 실행 제어 ─────────────────────────

let running: Promise<void> | null = null;
let rerun = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;

/** 곧 동기화 (기기에서 고친 직후 · 앱이 앞으로 나올 때) */
export function requestSync(delayMs = 300) {
  if (!LOCAL_DB_ENABLED) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void syncNow();
  }, delayMs);
}

/** 지금 동기화하고 끝날 때까지 기다림 (이미 도는 중이면 한 번 더) */
export function syncNow(): Promise<void> {
  if (!LOCAL_DB_ENABLED) return Promise.resolve();
  if (running) {
    rerun = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        rerun = false;
        await runOnce();
      } while (rerun);
    } finally {
      running = null;
    }
  })();
  return running;
}

function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void syncNow();
  }, retryDelayMs(failures));
  failures++;
}

let started = false;
/** 앱 시작 시 한 번 — 앞으로 나올 때마다 동기화 */
export function startSync() {
  if (!LOCAL_DB_ENABLED || started) return;
  started = true;
  AppState.addEventListener('change', (s) => {
    if (s === 'active') requestSync(0);
  });
  requestSync(0);
}

class OfflineError extends Error {}
class MissingTableError extends Error {}

async function runOnce() {
  const userId = await localUserId();
  if (!userId) return;
  setState({ syncing: true });
  let changed = false;
  try {
    changed = (await pushAll()) || changed;
    changed = (await pullAll()) || changed;
    failures = 0;
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    setState({ online: true });
  } catch (e) {
    if (e instanceof OfflineError) setState({ online: false });
    scheduleRetry();
  } finally {
    await refreshPending();
    setState({ syncing: false });
    if (changed) emitDataChanged();
  }
}

// ───────────────────────── 올리기 ─────────────────────────

/** 큐를 순서대로 올림. 로컬 값이 바뀌었으면(재번호·거절 되돌림) true */
async function pushAll(): Promise<boolean> {
  let changed = false;
  for (;;) {
    const op = await peekOutbox();
    if (!op) return changed;
    const res = await send(op);
    if (!res.error && res.matched === 0) {
      changed = (await handleNoMatch(op)) || changed;
      continue;
    }
    if (!res.error) {
      await removeOutbox(op.seq);
      continue;
    }
    const outcome = classifyPushError({ ...res.error, status: res.status });
    switch (outcome) {
      case 'already_exists':
        await removeOutbox(op.seq);
        break;
      case 'offline':
        throw new OfflineError();
      case 'retry':
        await updateOutbox(op.seq, { attempts: op.attempts + 1 });
        throw new Error('retry');
      case 'round_conflict':
        if (op.attempts >= 3) {
          await reject(op);
        } else {
          await renumberRound(op);
        }
        changed = true;
        break;
      case 'goal_conflict':
        if (op.attempts >= 3) await reject(op);
        else await mergeGoal(op);
        changed = true;
        break;
      case 'favorite_conflict':
        if (op.attempts >= 3) await reject(op);
        else await mergeFavorite(op);
        changed = true;
        break;
      case 'rejected':
        await reject(op);
        changed = true;
        break;
    }
  }
}

async function send(op: OutboxOp): Promise<{ error: any; status: number; matched?: number }> {
  const supabase = getSupabase();
  const payload = pushPayload(op);
  if (op.kind === 'insert') {
    const res = await supabase.from(op.table).insert({ id: op.rowId, ...payload });
    return { error: res.error, status: res.status };
  }
  // 최근 수정 우선: 서버 행이 이 수정보다 나중에 고쳐졌으면 0행 (DB set_sync_times 와 짝)
  const res = await supabase
    .from(op.table)
    .update(payload)
    .eq('id', op.rowId)
    .lte('updated_at', op.updatedAt)
    .select('id');
  return { error: res.error, status: res.status, matched: res.data?.length };
}

/**
 * 고친 행이 0행 — 서버가 더 나중에 고쳤거나(최근 수정 우선, 그대로 버림),
 * 보존 기간이 지나 서버에서 영구 삭제됨(domain goneUpdateAction). 로컬 값이 바뀌었으면 true
 */
async function handleNoMatch(op: OutboxOp): Promise<boolean> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from(op.table)
    .select('id')
    .eq('id', op.rowId)
    .maybeSingle();
  if (error) throw new OfflineError();
  if (data) {
    await removeOutbox(op.seq);
    return false;
  }
  const local = await readRow<Record<string, any>>(op.table, op.rowId);
  if (local && goneUpdateAction(op.table, op.patch, local) === 'reinsert') {
    // 영구 삭제된 id 로는 다시 넣을 수 없으므로(DB purged_rows) 새 id 로 행 전체를 insert
    const id = newId();
    await retargetOutbox(op.table, op.rowId, id);
    const { user_id: _u, server_updated_at: _s, ...row } = local;
    await updateOutbox(op.seq, { kind: 'insert', patch: { ...row, id } });
    await deleteRow(op.table, op.rowId);
    await writeLocal([{ tbl: op.table, id, data: { ...local, id } }]);
    return true;
  }
  await removeOutbox(op.seq);
  await deleteRow(op.table, op.rowId);
  return true;
}

/** 같은 작품 같은 회차 번호가 서버에 이미 있음 → 서버·기기 회차 다음 번호로 다시 매김 */
async function renumberRound(op: OutboxOp) {
  const local = await readRow<Record<string, any>>('records', op.rowId);
  const workId = (op.patch.work_id as string | undefined) ?? local?.work_id;
  const { data, error } = await getSupabase().from('records').select('round').eq('work_id', workId);
  if (error) throw new OfflineError();
  const others = (await readRows<{ id: string; round: number }>('records', workId)).filter(
    (r) => r.id !== op.rowId,
  );
  const round = nextRoundNumber([...(data ?? []), ...others]);
  await updateOutbox(op.seq, { patch: { ...op.patch, round }, attempts: op.attempts + 1 });
  if (local) await writeLocal([{ tbl: 'records', id: op.rowId, data: { ...local, round } }]);
}

/** 같은 해·종류·달 목표가 서버에 이미 있음(다른 기기에서 만듦) → 그 행에 이 변경을 합침 */
async function mergeGoal(op: OutboxOp) {
  const local = await readRow<Record<string, any>>('goals', op.rowId);
  const year = op.patch.year ?? local?.year;
  const type = op.patch.type ?? local?.type;
  // month 가 없으면(null · 이전 기기 행) 올해 목표
  const month = (op.patch.month ?? local?.month ?? null) as number | null;
  const query = getSupabase().from('goals').select('*').eq('year', year).eq('type', type);
  const { data, error } = await (
    month === null ? query.is('month', null) : query.eq('month', month)
  ).maybeSingle();
  if (error) throw new OfflineError();
  if (!data) {
    await updateOutbox(op.seq, { attempts: op.attempts + 1 });
    return;
  }
  await retargetOutbox('goals', op.rowId, data.id);
  await updateOutbox(op.seq, { attempts: op.attempts + 1 });
  await deleteRow('goals', op.rowId);
  await writeLocal([{ tbl: 'goals', id: data.id, data: { ...data, ...op.patch, id: data.id } }]);
}

/**
 * 같은 작품의 찜이 서버에 이미 있음(다른 기기에서 찜했거나 풀어 둔 행) → 그 행에 합침.
 * 뒤이은 큐 항목(풀기 등)도 같은 행으로 옮기고, 어느 쪽이 남을지는 최근 수정 우선으로 정해짐
 */
async function mergeFavorite(op: OutboxOp) {
  const local = await readRow<Record<string, any>>('favorites', op.rowId);
  const { data, error } = await getSupabase()
    .from('favorites')
    .select('*')
    .eq('work_id', op.patch.work_id ?? local?.work_id)
    .maybeSingle();
  if (error) throw new OfflineError();
  await updateOutbox(op.seq, { attempts: op.attempts + 1 });
  if (!data) return;
  await retargetOutbox('favorites', op.rowId, data.id);
  await deleteRow('favorites', op.rowId);
  await writeLocal([
    { tbl: 'favorites', id: data.id, data: { ...data, ...(local ?? op.patch), id: data.id } },
  ]);
}

/** 서버가 거절한 변경 — 버리고 서버 값으로 되돌림 (서버에 없으면 로컬에서도 지움) */
async function reject(op: OutboxOp) {
  await removeOutbox(op.seq);
  setState({ rejected: state.rejected + 1 });
  const { data, error } = await getSupabase()
    .from(op.table)
    .select('*')
    .eq('id', op.rowId)
    .maybeSingle();
  // 서버에 아직 없는 테이블(마이그레이션 전) — 받기로 되돌릴 수 없으므로 로컬에서 지움
  if (isMissingTable(error)) return deleteRow(op.table, op.rowId);
  if (error) return; // 다음 받기에서 맞춰짐
  if (data) await applyPulled(op.table, [data], 'id', true);
  else await deleteRow(op.table, op.rowId);
}

// ───────────────────────── 받기 ─────────────────────────

async function pullPages(
  page: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>,
): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) {
      if (isMissingTable(error)) throw new MissingTableError();
      throw classifyPushError(error) === 'offline' ? new OfflineError() : new Error(error.message);
    }
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

async function pullAll(): Promise<boolean> {
  const supabase = getSupabase();
  const cursor = await getMeta('cursor');
  const startedAt = new Date();
  // 오래 받지 못했으면 그 사이 서버가 묘비를 영구 삭제했을 수 있음 → 처음부터 다시 받고 서버에 없는 행을 지움
  const full = needsFullResync(cursor, await getMeta('pulled_at'), startedAt);
  const since = full ? null : pullSince(cursor);
  const seen: (string | null)[] = [];
  let changed = 0;
  // 새 테이블을 처음 받아 행이 있으면, 그 행이 가리키는 오래된 작품 · 판본도 빠지지 않게 전부 받음
  let cacheSince = since;
  const firstPulled: LocalTable[] = [];

  const replaceMissing = async (tbl: LocalTable, rows: any[], pk: string) => {
    if (!full) return;
    const serverIds = new Set(rows.map((r) => String(r[pk])));
    const missing = rowsMissingOnServer(
      await localRowIds(tbl),
      serverIds,
      await pendingRowIds(tbl),
    );
    changed += await deleteRows(tbl, missing);
  };

  for (const tbl of PULL_USER_TABLES) {
    const pk = primaryKey(tbl);
    const added = ADDED_TABLES.includes(tbl);
    const pulledBefore = !added || !!(await getMeta(`pulled:${tbl}`));
    const from = tableSince(tbl, since, pulledBefore);
    let rows: any[];
    try {
      rows = await pullPages((a, b) => {
        let q = supabase.from(tbl).select('*');
        if (from) q = q.gt('server_updated_at', from);
        return q.order('server_updated_at').order(pk).range(a, b);
      });
    } catch (e) {
      // 서버에 아직 없는 새 테이블 — 이 테이블만 건너뛰고 나머지는 계속
      if (added && e instanceof MissingTableError) continue;
      throw e;
    }
    if (!pulledBefore) {
      firstPulled.push(tbl);
      if (rows.length) cacheSince = null;
    }
    changed += await applyPulled(tbl, rows, pk);
    await replaceMissing(tbl, rows, pk);
    for (const r of rows) seen.push(r.server_updated_at);
  }

  for (const [tbl, fn] of [
    ['works', 'sync_pull_works'],
    ['editions', 'sync_pull_editions'],
  ] as const) {
    const rows = await pullPages((a, b) =>
      supabase.rpc(fn, { p_since: cacheSince }).order('id').range(a, b),
    );
    changed += await applyPulled(tbl, rows);
    await replaceMissing(tbl, rows, 'id');
    for (const r of rows) seen.push(r.updated_at);
  }

  changed += await pruneLocalTombstones(startedAt);
  await setMeta('cursor', advanceCursor(cursor, seen) ?? new Date(0).toISOString());
  for (const tbl of firstPulled) await setMeta(`pulled:${tbl}`, startedAt.toISOString());
  await setMeta('pulled_at', startedAt.toISOString());
  return changed > 0;
}

/** 오래된 묘비를 서버보다 먼저 로컬에서 지움 (domain expiredLocalTombstones) — 지운 행 수 */
async function pruneLocalTombstones(now: Date): Promise<number> {
  let n = 0;
  const records = expiredLocalTombstones(await readTombstones('records'), now);
  for (const tbl of [
    'reviews',
    'quote_cards',
    'goals',
    'user_cover_overrides',
    'favorites',
  ] as const) {
    const expired = expiredLocalTombstones(await readTombstones(tbl), now);
    if (tbl === 'reviews' && records.length) {
      expired.push(...reviewsOfRecords(await readRows('reviews'), new Set(records)));
    }
    n += await deleteRows(tbl, expired);
  }
  n += await deleteRows('records', records);
  return n;
}

/** 방금 온라인으로 만든 작품(검색 등록 · 직접 등록)을 바로 로컬에 받아 둠 */
export async function cacheWork(workId: string): Promise<void> {
  if (!LOCAL_DB_ENABLED) return;
  const supabase = getSupabase();
  const [work, editions] = await Promise.all([
    supabase.from('works').select('*').eq('id', workId).maybeSingle(),
    supabase.from('editions').select('*').eq('work_id', workId),
  ]);
  if (work.data) await applyPulled('works', [work.data]);
  if (editions.data) await applyPulled('editions', editions.data);
}

/**
 * 로컬 읽기 전에 — 이 사용자로 한 번이라도 받아 둔 적이 없으면 먼저 받음.
 * 처음인데 연결이 없으면 보여 줄 것이 없으므로 network 오류.
 */
export async function ensureLocalReady(): Promise<string> {
  const userId = await localUserId();
  if (!userId) throw new ApiError('bad_request', '로그인이 필요해요.');
  if (!(await getMeta('cursor'))) await syncNow();
  if (!(await getMeta('cursor'))) {
    throw new ApiError('network', '처음 한 번은 인터넷 연결이 필요해요. 연결을 확인해 주세요.');
  }
  return userId;
}

// ───────────────────────── 로그아웃 ─────────────────────────

/** 로그아웃 전 올리기를 기다리는 최대 시간 — 연결이 느려도 대화상자가 너무 늦게 뜨지 않게 */
const SIGN_OUT_SYNC_TIMEOUT_MS = 8_000;

/** 로그아웃 전에 — 남은 변경이 있으면 먼저 올려 보고, 그래도 남은 건수를 돌려줌 */
export async function pendingBeforeSignOut(): Promise<number> {
  if (!LOCAL_DB_ENABLED || !(await localUserId())) return 0;
  if ((await outboxSummary()).count === 0) return 0;
  await Promise.race([
    syncNow().catch(() => undefined),
    new Promise((r) => setTimeout(r, SIGN_OUT_SYNC_TIMEOUT_MS)),
  ]);
  await refreshPending();
  return state.pending;
}

/** 지우려는데 올리지 못한 변경이 남아 있고 사용자가 확인하지 않았을 때 */
export class PendingChangesError extends Error {
  constructor(readonly pending: number) {
    super(`아직 올리지 못한 변경 ${pending}건이 있어요.`);
  }
}

/** 지우기 전 확인 — 확인 없이 대기 건을 지우려 하면 PendingChangesError */
export async function assertCanDiscard(confirmedLoss: boolean): Promise<string | null> {
  if (!LOCAL_DB_ENABLED) return null;
  const userId = await localUserId();
  if (!userId) return null;
  const { count } = await outboxSummary();
  if (!canDiscardLocal(count, confirmedLoss)) throw new PendingChangesError(count);
  return userId;
}

/** 이 사용자의 기기 데이터를 지움 — 돌고 있는 동기화가 끝난 뒤 */
export async function discardLocalData(userId: string | null): Promise<void> {
  if (!LOCAL_DB_ENABLED || !userId) return;
  if (retryTimer) clearTimeout(retryTimer);
  if (debounceTimer) clearTimeout(debounceTimer);
  retryTimer = debounceTimer = null;
  await running?.catch(() => undefined);
  await discardLocal(userId);
  pendingWorkIds = new Set();
  setState({ online: true, pending: 0, syncing: false, rejected: 0 });
  emitDataChanged();
}

/** 로컬 테이블 이름 (타입 확인용 재노출) */
export type { LocalTable };
