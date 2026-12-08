import {
  DATE_FIELD,
  nextRoundNumber,
  reviewVisibilityChange,
  type RecordPatch,
} from '@/domain/status';
import type { IsoDate, RecordDates, RecordStatus } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRows, type LocalChange } from './local/db';
import { ensureLocalReady } from './local/sync';
import { localInsert, localUpdate, nowIso } from './local/write';

/**
 * 기기(iOS · Android)는 로컬 DB 에 쓰고 연결되면 올림(오프라인 · 동기화, local/), 웹은 Supabase 직결.
 * 리뷰 숨김·복원은 서버 트리거가 하지만 로컬 화면도 바로 맞도록 같은 규칙(domain/status)으로 로컬에만 반영.
 */
async function localReviewVisibility(
  recordId: string,
  from: RecordStatus,
  to: RecordStatus,
): Promise<LocalChange[]> {
  const change = reviewVisibilityChange(from, to);
  if (change === 'none') return [];
  const hidden = change === 'hide';
  const reviews = await readRows<Record<string, any>>('reviews');
  return reviews
    .filter((r) => r.record_id === recordId && r.hidden !== hidden)
    .map((r) => ({ tbl: 'reviews' as const, id: r.id, data: { ...r, hidden } }));
}

const COLUMN: Record<keyof RecordDates, string> = {
  plannedDate: 'planned_date',
  startedDate: 'started_date',
  finishedDate: 'finished_date',
};

export type CreateRecordInput = {
  workId: string;
  editionId: string | null;
  status: RecordStatus;
  /** 고른 상태의 날짜. null = 날짜 없음 */
  date: IsoDate | null;
  /** 회차 평점 — 완료로 바로 기록할 때 (W11). 없으면 비움 */
  rating?: number | null;
  /** 관람 · 독서 방식 (domain/medium) */
  medium?: string | null;
  /** domain/tags addTag 로 정리한 태그 */
  tags?: string[];
};

/**
 * 새 기록(회차) — 회차 번호는 기존 회차(삭제된 것 포함) 다음 번호.
 * 동시에 두 번 눌러 번호가 겹치면(unique 위반) 한 번 다시 계산.
 */
export async function createRecord(
  input: CreateRecordInput,
  retry = true,
): Promise<{ id: string; round: number }> {
  if (LOCAL_DB_ENABLED) {
    await ensureLocalReady();
    // 기기에 있는 회차(삭제 포함) 다음 번호. 다른 기기와 겹치면 올릴 때 다시 매김 (local/sync renumberRound)
    const rounds = await readRows<{ round: number }>('records', input.workId);
    const id = newId();
    const round = nextRoundNumber(rounds);
    await localInsert(
      'records',
      {
        id,
        work_id: input.workId,
        edition_id: input.editionId,
        round,
        status: input.status,
        planned_date: null,
        started_date: null,
        finished_date: null,
        [COLUMN[DATE_FIELD[input.status]]]: input.date,
        rating: input.status === 'done' && input.rating != null ? input.rating : null,
        current_page: null,
        medium: input.medium ?? null,
        tags: input.tags ?? [],
      },
      input.workId,
    );
    return { id, round };
  }
  const supabase = getSupabase();
  const { data: rounds, error: readError } = await supabase
    .from('records')
    .select('round')
    .eq('work_id', input.workId);
  if (readError) throw new ApiError('internal', '기록을 불러오지 못했어요.');

  const id = newId();
  const round = nextRoundNumber(rounds ?? []);
  const { error } = await supabase.from('records').insert({
    id,
    work_id: input.workId,
    edition_id: input.editionId,
    round,
    status: input.status,
    [COLUMN[DATE_FIELD[input.status]]]: input.date,
    ...(input.status === 'done' && input.rating != null ? { rating: input.rating } : {}),
    ...(input.medium ? { medium: input.medium } : {}),
    ...(input.tags?.length ? { tags: input.tags } : {}),
  });
  if (error?.code === '23505' && retry) return createRecord(input, false);
  if (error) throw new ApiError('internal', '기록을 저장하지 못했어요.');
  return { id, round };
}

export type ChangeStatusInput = {
  recordId: string;
  status: RecordStatus;
  /** 고른 상태의 날짜. 다른 상태 날짜는 그대로 둠 (PLANNING §2.1) */
  date: IsoDate | null;
};

/** 05 같은 회차 안에서 상태 바꾸기. 리뷰 숨김·복원은 DB 트리거가 함 */
export async function changeRecordStatus(input: ChangeStatusInput): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate(
      'records',
      input.recordId,
      { status: input.status, [COLUMN[DATE_FIELD[input.status]]]: input.date },
      { extra: (cur) => localReviewVisibility(input.recordId, cur.status, input.status) },
    );
    return;
  }
  const { error } = await getSupabase()
    .from('records')
    .update({ status: input.status, [COLUMN[DATE_FIELD[input.status]]]: input.date })
    .eq('id', input.recordId);
  if (error) throw new ApiError('internal', '상태를 바꾸지 못했어요.');
}

/** 회차 평점 (0.5~5.0, null = 지우기) */
export async function setRecordRating(recordId: string, rating: number | null): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate('records', recordId, { rating });
    return;
  }
  const { error } = await getSupabase().from('records').update({ rating }).eq('id', recordId);
  if (error) throw new ApiError('internal', '평점을 저장하지 못했어요.');
}

export type RecordMeta = { medium: string | null; tags: string[] };

/** 회차의 관람 · 독서 방식과 태그 (DB check: records_medium_check · records_tags_check) */
export async function setRecordMeta(recordId: string, meta: RecordMeta): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate('records', recordId, { medium: meta.medium, tags: meta.tags });
    return;
  }
  const { error } = await getSupabase()
    .from('records')
    .update({ medium: meta.medium, tags: meta.tags })
    .eq('id', recordId);
  if (error) throw new ApiError('internal', '방식 · 태그를 저장하지 못했어요.');
}

/** 책 진행률 — 현재 페이지 (null = 지우기, DB check: records_current_page_check) */
export async function setCurrentPage(recordId: string, page: number | null): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate('records', recordId, { current_page: page });
    return;
  }
  const { error } = await getSupabase()
    .from('records')
    .update({ current_page: page })
    .eq('id', recordId);
  if (error) throw new ApiError('internal', '현재 페이지를 저장하지 못했어요.');
}

/** 회차 삭제 — 소프트 삭제. 회차 번호는 재사용하지 않음 */
export async function deleteRecord(recordId: string): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate('records', recordId, { deleted_at: nowIso() });
    return;
  }
  const { error } = await getSupabase()
    .from('records')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', recordId);
  if (error) throw new ApiError('internal', '기록을 삭제하지 못했어요.');
}

/**
 * W11 웹 상태 모달 — 상태·세 날짜·(완료면) 평점을 한 번에 (domain/status recordEditPatch).
 * 리뷰 숨김·복원은 DB 트리거가 함
 */
export async function updateRecord(recordId: string, patch: RecordPatch): Promise<void> {
  const row: Record<string, unknown> = {
    status: patch.status,
    planned_date: patch.plannedDate,
    started_date: patch.startedDate,
    finished_date: patch.finishedDate,
  };
  if (patch.rating !== undefined) row.rating = patch.rating;
  if (LOCAL_DB_ENABLED) {
    await localUpdate('records', recordId, row, {
      extra: (cur) => localReviewVisibility(recordId, cur.status, patch.status),
    });
    return;
  }
  const { error } = await getSupabase().from('records').update(row).eq('id', recordId);
  if (error) throw new ApiError('internal', '기록을 저장하지 못했어요.');
}
