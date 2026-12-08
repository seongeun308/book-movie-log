import { applyLocalPatch, type PushTable } from '@/domain/sync';

import { ApiError } from '../errors';
import { readRow, writeLocal, type LocalChange } from './db';
import { ensureLocalReady, requestSync } from './sync';

type Row = Record<string, any>;

let lastTs = 0;
/** 기기 수정 시각 — 같은 ms 에 두 번 고쳐도 순서가 유지되게 늘 증가 */
export function nowIso(): string {
  const t = Math.max(Date.now(), lastTs + 1);
  lastTs = t;
  return new Date(t).toISOString();
}

/** 새 행 — 로컬에 쓰고 큐에 insert */
export async function localInsert(
  tbl: PushTable,
  data: Row & { id: string },
  workId: string | null,
  extra: LocalChange[] = [],
): Promise<void> {
  const userId = await ensureLocalReady();
  const now = nowIso();
  const row = { created_at: now, deleted_at: null, ...data, user_id: userId, updated_at: now };
  const { user_id: _omit, ...patch } = row;
  await writeLocal([
    { tbl, id: data.id, data: row, op: { kind: 'insert', patch, updatedAt: now, workId } },
    ...extra,
  ]);
  requestSync();
}

/** 행 고치기 — 바뀐 필드만 큐에. extra 는 같은 트랜잭션에 함께 쓸 로컬 변경(리뷰 숨김 등) */
export async function localUpdate(
  tbl: PushTable,
  id: string,
  patch: Row,
  opts: { workId?: string | null; extra?: (current: Row) => Promise<LocalChange[]> } = {},
): Promise<Row> {
  await ensureLocalReady();
  const current = await readRow<Row>(tbl, id);
  if (!current) throw new ApiError('not_found', '기록을 찾을 수 없어요.');
  const now = nowIso();
  const data = applyLocalPatch(current, patch, now);
  const workId = opts.workId ?? current.work_id ?? null;
  const extra = opts.extra ? await opts.extra(current) : [];
  await writeLocal([
    { tbl, id, data, op: { kind: 'update', patch, updatedAt: now, workId } },
    ...extra,
  ]);
  requestSync();
  return data;
}
