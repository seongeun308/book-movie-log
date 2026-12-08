import type { LocalTable, OutboxOp, PushTable } from '@/domain/sync';

/**
 * 웹은 로컬 DB 없이 지금처럼 Supabase 직결 (오프라인 대상 아님 — ① 결정).
 * repositories 는 LOCAL_DB_ENABLED 를 보고 분기하므로 아래 함수는 불리지 않음.
 */
export const LOCAL_DB_ENABLED = false;

type Row = Record<string, any>;

export type LocalChange = {
  tbl: PushTable;
  id: string;
  data: Row;
  op?: { kind: 'insert' | 'update'; patch: Row; updatedAt: string; workId: string | null };
};

function unavailable(): never {
  throw new Error('웹에는 로컬 DB 가 없어요.');
}

export async function readRows<T = Row>(_tbl: LocalTable, _workId?: string): Promise<T[]> {
  return unavailable();
}
export async function readRow<T = Row>(_tbl: LocalTable, _id: string): Promise<T | null> {
  return unavailable();
}
export async function writeLocal(_changes: LocalChange[]): Promise<void> {
  unavailable();
}
export async function applyPulled(
  _tbl: LocalTable,
  _rows: Row[],
  _pk?: string,
  _force?: boolean,
): Promise<number> {
  return unavailable();
}
export async function deleteRow(_tbl: LocalTable, _id: string): Promise<void> {
  unavailable();
}
export async function peekOutbox(): Promise<OutboxOp | null> {
  return null;
}
export async function removeOutbox(_seq: number): Promise<void> {}
export async function updateOutbox(
  _seq: number,
  _fields: { patch?: Row; attempts?: number; kind?: 'insert' | 'update'; rowId?: string },
): Promise<void> {}
export async function retargetOutbox(
  _tbl: PushTable,
  _fromId: string,
  _toId: string,
): Promise<void> {}
export async function outboxSummary(): Promise<{ count: number; workIds: string[] }> {
  return { count: 0, workIds: [] };
}
export async function getMeta(_key: string): Promise<string | null> {
  return null;
}
export async function setMeta(_key: string, _value: string | null): Promise<void> {}
export async function selectUser(_userId: string): Promise<void> {}
export async function lastUser(): Promise<string | null> {
  return null;
}
export async function discardLocal(_userId: string): Promise<void> {}
export async function localRowIds(_tbl: LocalTable): Promise<string[]> {
  return unavailable();
}
export async function pendingRowIds(_tbl: LocalTable): Promise<Set<string>> {
  return unavailable();
}
export async function deleteRows(_tbl: LocalTable, _ids: readonly string[]): Promise<number> {
  return unavailable();
}
export async function readTombstones<T = Row>(_tbl: LocalTable): Promise<T[]> {
  return unavailable();
}
