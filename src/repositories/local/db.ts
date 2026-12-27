import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';

import { localDbName, type LocalTable, type OutboxOp, type PushTable } from '@/domain/sync';

/**
 * 기기 로컬 DB (expo-sqlite) — 오프라인 · 동기화 (IMPLEMENTATION §5-1).
 * 웹은 db.web.ts (로컬 DB 없음, 지금처럼 Supabase 직결).
 *
 * 행은 서버 행 모양(JSON, snake_case) 그대로 저장 — repositories 의 변환 함수를 그대로 씀.
 *   rows   (tbl, id) → data JSON, work_id 는 작품별 조회용
 *   outbox 올리지 못한 변경 (seq 순서대로 올림)
 *   meta   받기 커서 · 마지막으로 받은 시각(pulled_at — 전체 재동기화 판단, domain/retention)
 *
 * 파일은 계정마다 따로(domain localDbName). 다른 계정으로 로그인해도 이전 계정의 큐를 지우지 않고,
 * 그 계정으로 다시 로그인하면 이어서 올라감. 지우는 것은 로그아웃 · 계정 삭제 때만(discardLocal).
 */
export const LOCAL_DB_ENABLED = true;

const SCHEMA_VERSION = 1;

/** 마지막 사용자 — 오프라인에서 토큰 갱신에 실패했을 때 어느 계정 파일을 열지 */
const LAST_USER_KEY = 'local-db-user';

let currentUser: string | null = null;
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** 이 사용자의 로컬 DB 를 씀 (로그인 · 계정 전환 때). 이전 계정 파일은 그대로 둠 */
export async function selectUser(userId: string): Promise<void> {
  if (currentUser === userId) return;
  await closeCurrent();
  currentUser = userId;
  await AsyncStorage.setItem(LAST_USER_KEY, userId);
}

/** 마지막으로 쓴 사용자 (로그아웃하면 없음) */
export function lastUser(): Promise<string | null> {
  return AsyncStorage.getItem(LAST_USER_KEY);
}

async function closeCurrent() {
  const p = dbPromise;
  dbPromise = null;
  if (p) await (await p.catch(() => null))?.closeAsync().catch(() => undefined);
}

function open(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const userId = currentUser ?? (await lastUser());
      if (!userId) throw new Error('로그인이 필요해요.');
      currentUser = userId;
      const db = await SQLite.openDatabaseAsync(localDbName(userId));
      await db.execAsync('PRAGMA journal_mode = WAL;');
      const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      if ((row?.user_version ?? 0) < SCHEMA_VERSION) {
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS rows (
            tbl TEXT NOT NULL, id TEXT NOT NULL, work_id TEXT, data TEXT NOT NULL,
            PRIMARY KEY (tbl, id)
          );
          CREATE INDEX IF NOT EXISTS rows_work ON rows (tbl, work_id);
          CREATE TABLE IF NOT EXISTS outbox (
            seq INTEGER PRIMARY KEY AUTOINCREMENT,
            tbl TEXT NOT NULL, row_id TEXT NOT NULL, kind TEXT NOT NULL,
            patch TEXT NOT NULL, updated_at TEXT NOT NULL, work_id TEXT,
            attempts INTEGER NOT NULL DEFAULT 0
          );
          CREATE INDEX IF NOT EXISTS outbox_row ON outbox (tbl, row_id);
          CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
          PRAGMA user_version = ${SCHEMA_VERSION};
        `);
      }
      return db;
    })();
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

type Row = Record<string, any>;

const workIdOf = (tbl: LocalTable, data: Row): string | null =>
  tbl === 'works' ? data.id : (data.work_id ?? null);

// ───────────────────────── 읽기 ─────────────────────────

export async function readRows<T = Row>(tbl: LocalTable, workId?: string): Promise<T[]> {
  const db = await open();
  const rows =
    workId === undefined
      ? await db.getAllAsync<{ data: string }>('SELECT data FROM rows WHERE tbl = ?', [tbl])
      : await db.getAllAsync<{ data: string }>(
          'SELECT data FROM rows WHERE tbl = ? AND work_id = ?',
          [tbl, workId],
        );
  return rows.map((r) => JSON.parse(r.data) as T);
}

export async function readRow<T = Row>(tbl: LocalTable, id: string): Promise<T | null> {
  const db = await open();
  const row = await db.getFirstAsync<{ data: string }>(
    'SELECT data FROM rows WHERE tbl = ? AND id = ?',
    [tbl, id],
  );
  return row ? (JSON.parse(row.data) as T) : null;
}

// ───────────────────────── 기기에서 쓰기 ─────────────────────────

export type LocalChange = {
  tbl: PushTable;
  id: string;
  /** 바뀐 뒤 행 전체 */
  data: Row;
  /** 큐에 넣을 변경. 없으면 로컬에만 씀(서버가 계산하는 값 — 리뷰 숨김 등) */
  op?: { kind: 'insert' | 'update'; patch: Row; updatedAt: string; workId: string | null };
};

/** 여러 행을 한 트랜잭션으로 — 행 저장 + 큐 추가 */
export async function writeLocal(changes: LocalChange[]): Promise<void> {
  const db = await open();
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const c of changes) {
      await tx.runAsync(
        'INSERT OR REPLACE INTO rows (tbl, id, work_id, data) VALUES (?, ?, ?, ?)',
        [c.tbl, c.id, workIdOf(c.tbl, c.data), JSON.stringify(c.data)],
      );
      if (c.op) {
        await tx.runAsync(
          'INSERT INTO outbox (tbl, row_id, kind, patch, updated_at, work_id) VALUES (?, ?, ?, ?, ?, ?)',
          [c.tbl, c.id, c.op.kind, JSON.stringify(c.op.patch), c.op.updatedAt, c.op.workId],
        );
      }
    }
  });
}

// ───────────────────────── 받아 온 행 ─────────────────────────

/**
 * 서버 행을 로컬에 반영. 큐에 남은 변경이 있는 행은 건너뜀(domain shouldApplyPulled).
 * force 면 큐와 상관없이 서버 값으로 덮음(거절된 변경 되돌리기). 실제로 바뀐 행 수를 돌려줌.
 */
export async function applyPulled(
  tbl: LocalTable,
  rows: Row[],
  pk = 'id',
  force = false,
): Promise<number> {
  if (!rows.length) return 0;
  const db = await open();
  let changed = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const data of rows) {
      const id = String(data[pk]);
      if (!force) {
        const pending = await tx.getFirstAsync(
          'SELECT 1 FROM outbox WHERE tbl = ? AND row_id = ? LIMIT 1',
          [tbl, id],
        );
        if (pending) continue;
      }
      const json = JSON.stringify(data);
      const cur = await tx.getFirstAsync<{ data: string }>(
        'SELECT data FROM rows WHERE tbl = ? AND id = ?',
        [tbl, id],
      );
      if (cur?.data === json) continue;
      await tx.runAsync(
        'INSERT OR REPLACE INTO rows (tbl, id, work_id, data) VALUES (?, ?, ?, ?)',
        [tbl, id, workIdOf(tbl, data), json],
      );
      changed++;
    }
  });
  return changed;
}

export async function deleteRow(tbl: LocalTable, id: string): Promise<void> {
  const db = await open();
  await db.runAsync('DELETE FROM rows WHERE tbl = ? AND id = ?', [tbl, id]);
}

/** 삭제 표시(deleted_at)가 있는 로컬 행만 — 오래된 묘비 정리용 */
export async function readTombstones<T = Row>(tbl: LocalTable): Promise<T[]> {
  const db = await open();
  const rows = await db.getAllAsync<{ data: string }>(
    "SELECT data FROM rows WHERE tbl = ? AND json_extract(data, '$.deleted_at') IS NOT NULL",
    [tbl],
  );
  return rows.map((r) => JSON.parse(r.data) as T);
}

/** 이 테이블의 로컬 행 id 전부 (전체 재동기화 뒤 서버에 없는 행 찾기) */
export async function localRowIds(tbl: LocalTable): Promise<string[]> {
  const db = await open();
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM rows WHERE tbl = ?', [tbl]);
  return rows.map((r) => r.id);
}

/** 큐에 올리지 못한 변경이 남은 행 id */
export async function pendingRowIds(tbl: LocalTable): Promise<Set<string>> {
  const db = await open();
  const rows = await db.getAllAsync<{ row_id: string }>(
    'SELECT DISTINCT row_id FROM outbox WHERE tbl = ?',
    [tbl],
  );
  return new Set(rows.map((r) => r.row_id));
}

/** 여러 행을 지움 — 큐에 변경이 남은 행은 건너뜀. 실제로 지운 수 */
export async function deleteRows(tbl: LocalTable, ids: readonly string[]): Promise<number> {
  if (!ids.length) return 0;
  const db = await open();
  let n = 0;
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const id of ids) {
      const res = await tx.runAsync(
        'DELETE FROM rows WHERE tbl = ? AND id = ? AND NOT EXISTS (SELECT 1 FROM outbox WHERE tbl = ? AND row_id = ?)',
        [tbl, id, tbl, id],
      );
      n += res.changes;
    }
  });
  return n;
}

// ───────────────────────── 큐 ─────────────────────────

type OutboxRecord = {
  seq: number;
  tbl: PushTable;
  row_id: string;
  kind: 'insert' | 'update';
  patch: string;
  updated_at: string;
  work_id: string | null;
  attempts: number;
};

const toOp = (r: OutboxRecord): OutboxOp => ({
  seq: r.seq,
  table: r.tbl,
  rowId: r.row_id,
  kind: r.kind,
  patch: JSON.parse(r.patch),
  updatedAt: r.updated_at,
  workId: r.work_id,
  attempts: r.attempts,
});

export async function peekOutbox(): Promise<OutboxOp | null> {
  const db = await open();
  const r = await db.getFirstAsync<OutboxRecord>('SELECT * FROM outbox ORDER BY seq LIMIT 1');
  return r ? toOp(r) : null;
}

export async function removeOutbox(seq: number): Promise<void> {
  const db = await open();
  await db.runAsync('DELETE FROM outbox WHERE seq = ?', [seq]);
}

/** 큐 항목의 보낼 값 · 시도 횟수를 고침 (회차 번호 재부여 등) */
export async function updateOutbox(
  seq: number,
  fields: { patch?: Row; attempts?: number; kind?: 'insert' | 'update'; rowId?: string },
): Promise<void> {
  const db = await open();
  const sets: string[] = [];
  const args: (string | number)[] = [];
  const set = (col: string, value: string | number) => {
    sets.push(`${col} = ?`);
    args.push(value);
  };
  if (fields.patch) set('patch', JSON.stringify(fields.patch));
  if (fields.attempts !== undefined) set('attempts', fields.attempts);
  if (fields.kind) set('kind', fields.kind);
  if (fields.rowId) set('row_id', fields.rowId);
  if (!sets.length) return;
  await db.runAsync(`UPDATE outbox SET ${sets.join(', ')} WHERE seq = ?`, [...args, seq]);
}

/** 한 행의 큐 항목을 다른 id 로 옮김 (목표 · 찜 충돌 — 서버 행에 합칠 때) */
export async function retargetOutbox(tbl: PushTable, fromId: string, toId: string): Promise<void> {
  const db = await open();
  await db.runAsync("UPDATE outbox SET row_id = ?, kind = 'update' WHERE tbl = ? AND row_id = ?", [
    toId,
    tbl,
    fromId,
  ]);
}

export async function outboxSummary(): Promise<{ count: number; workIds: string[] }> {
  const db = await open();
  const rows = await db.getAllAsync<{ work_id: string | null; n: number }>(
    'SELECT work_id, COUNT(*) AS n FROM outbox GROUP BY work_id',
  );
  return {
    count: rows.reduce((a, r) => a + r.n, 0),
    workIds: rows.map((r) => r.work_id).filter((w): w is string => !!w),
  };
}

// ───────────────────────── meta ─────────────────────────

export async function getMeta(key: string): Promise<string | null> {
  const db = await open();
  const r = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM meta WHERE key = ?',
    [key],
  );
  return r?.value ?? null;
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  const db = await open();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
}

/**
 * 이 사용자의 기기 데이터를 지움 (로그아웃 · 계정 삭제). 올리지 못한 변경도 사라지므로
 * 부르는 쪽이 domain canDiscardLocal 로 확인을 받은 뒤에만.
 */
export async function discardLocal(userId: string): Promise<void> {
  if (currentUser === userId) {
    const db = await open().catch(() => null);
    await db
      ?.execAsync('DELETE FROM rows; DELETE FROM outbox; DELETE FROM meta;')
      .catch(() => undefined);
    await closeCurrent();
    currentUser = null;
  }
  await SQLite.deleteDatabaseAsync(localDbName(userId)).catch(() => undefined);
  if ((await lastUser()) === userId) await AsyncStorage.removeItem(LAST_USER_KEY);
}
