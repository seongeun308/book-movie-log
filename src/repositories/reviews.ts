import { normalizeDraft, type ReviewDraft, type ReviewItem } from '@/domain/review';
import { canWriteReview } from '@/domain/status';
import type { WorkType } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRow, readRows } from './local/db';
import { ensureLocalReady } from './local/sync';
import { localInsert, localUpdate, nowIso } from './local/write';

/**
 * 기기 로컬 DB 에서 리뷰 + 회차(+ 작품 · 판본) — PostgREST 조인 결과와 같은 모양으로 만들어 toReview 를 그대로 씀.
 * 지운 리뷰 · 지운 회차의 리뷰는 뺌
 */
async function localReviewRows(filter: (rec: any) => boolean, withWork: boolean): Promise<any[]> {
  await ensureLocalReady();
  const [reviews, records, works, editions] = await Promise.all([
    readRows<any>('reviews'),
    readRows<any>('records'),
    withWork ? readRows<any>('works') : Promise.resolve([]),
    withWork ? readRows<any>('editions') : Promise.resolve([]),
  ]);
  const recordById = new Map(records.map((r) => [r.id as string, r]));
  const workById = new Map(works.map((w) => [w.id as string, w]));
  const editionById = new Map(editions.map((e) => [e.id as string, e]));
  return reviews
    .filter((rv) => !rv.deleted_at)
    .map((rv) => ({ rv, rec: recordById.get(rv.record_id) }))
    .filter(({ rec }) => rec && !rec.deleted_at && filter(rec))
    .filter(({ rec }) => !withWork || workById.has(rec.work_id))
    .map(({ rv, rec }) => ({
      ...rv,
      records: {
        ...rec,
        works: workById.get(rec.work_id) ?? null,
        editions: rec.edition_id ? (editionById.get(rec.edition_id) ?? null) : null,
      },
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export type ReviewWork = {
  id: string;
  type: WorkType;
  title: string;
  coverUrl: string | null;
  palette: string[] | null;
};

/** 19 리뷰 모아보기 한 줄 — 작품 정보를 함께 */
export type ReviewFeedItem = ReviewItem & { work: ReviewWork };

const RECORD_COLUMNS = 'id, round, rating, status, work_id, deleted_at';

// DB 행 → 도메인 타입 변환 지점
function toReview(r: any): ReviewItem {
  const rec = r.records;
  return {
    id: r.id,
    recordId: r.record_id,
    workId: rec.work_id,
    round: rec.round,
    rating: rec.rating === null ? null : Number(rec.rating),
    oneLiner: r.one_liner,
    body: r.body,
    hasSpoiler: r.has_spoiler,
    hidden: r.hidden,
    createdAt: r.created_at,
  };
}

/** 04 · 04-1 — 이 작품의 리뷰 전체 (숨김 포함: 상세에서 "숨겨진 리뷰 N개" 안내용) */
export async function fetchWorkReviews(workId: string): Promise<ReviewItem[]> {
  if (LOCAL_DB_ENABLED) {
    return (await localReviewRows((rec) => rec.work_id === workId, false)).map(toReview);
  }
  const { data, error } = await getSupabase()
    .from('reviews')
    .select(
      `id, record_id, one_liner, body, has_spoiler, hidden, created_at, records!inner(${RECORD_COLUMNS})`,
    )
    .eq('records.work_id', workId)
    .is('records.deleted_at', null)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw new ApiError('internal', '리뷰를 불러오지 못했어요.');
  return (data ?? []).map(toReview);
}

/**
 * 19 — 모든 작품의 리뷰 (숨김 제외). 개인 기록 규모라 한 번에 받고 화면에서 거름·정렬.
 * 리뷰가 아주 많아지면(수천 개) 서버 검색·페이지로 바꿈 (M5 pg_trgm)
 */
export async function fetchAllReviews(): Promise<ReviewFeedItem[]> {
  const { data, error } = LOCAL_DB_ENABLED
    ? {
        data: (await localReviewRows(() => true, true)).filter((r) => !r.hidden).slice(0, 1000),
        error: null,
      }
    : await getSupabase()
        .from('reviews')
        .select(
          `id, record_id, one_liner, body, has_spoiler, hidden, created_at,
       records!inner(${RECORD_COLUMNS}, editions(cover_url, palette), works!inner(id, type, title, cover_url, palette))`,
        )
        .is('records.deleted_at', null)
        .eq('hidden', false)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1000);
  if (error) throw new ApiError('internal', '리뷰를 불러오지 못했어요.');
  return (data ?? []).map((r: any) => {
    const w = r.records.works;
    const e = r.records.editions;
    return {
      ...toReview(r),
      work: {
        id: w.id,
        type: w.type,
        title: w.title,
        // 책은 그 회차 판본 표지 먼저 (표지 바꾸기 반영은 M5 목록과 함께)
        coverUrl: e?.cover_url ?? w.cover_url,
        palette: e?.palette ?? w.palette,
      },
    };
  });
}

export type SaveReviewInput = {
  recordId: string;
  /** 없으면 새 리뷰 */
  reviewId?: string;
  draft: ReviewDraft;
  /** 회차 평점이 바뀌었을 때만 같이 저장 */
  ratingChanged: boolean;
};

/** 06 저장 — 리뷰 글 + (바뀌었으면) 회차 평점. 완료 회차 확인은 DB 트리거 */
export async function saveReview(input: SaveReviewInput): Promise<{ id: string }> {
  if (LOCAL_DB_ENABLED) return saveReviewLocal(input);
  const supabase = getSupabase();
  const fields = normalizeDraft(input.draft);
  const row = { one_liner: fields.oneLiner, body: fields.body, has_spoiler: fields.hasSpoiler };
  const id = input.reviewId ?? newId();
  const { error } = input.reviewId
    ? await supabase.from('reviews').update(row).eq('id', id)
    : await supabase.from('reviews').insert({ id, record_id: input.recordId, ...row });
  if (error?.code === '23514' && !input.reviewId) {
    throw new ApiError('bad_request', '리뷰는 완료한 회차에만 쓸 수 있어요.');
  }
  if (error) throw new ApiError('internal', '리뷰를 저장하지 못했어요.');

  if (input.ratingChanged) {
    const { error: ratingError } = await supabase
      .from('records')
      .update({ rating: input.draft.rating })
      .eq('id', input.recordId);
    if (ratingError) throw new ApiError('internal', '리뷰는 저장했지만 평점을 바꾸지 못했어요.');
  }
  return { id };
}

/** 리뷰 삭제 — 소프트 삭제 */
export async function deleteReview(reviewId: string): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    const review = await readRow<any>('reviews', reviewId);
    const rec = review ? await readRow<any>('records', review.record_id) : null;
    await localUpdate('reviews', reviewId, { deleted_at: nowIso() }, { workId: rec?.work_id });
    return;
  }
  const { error } = await getSupabase()
    .from('reviews')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', reviewId);
  if (error) throw new ApiError('internal', '리뷰를 삭제하지 못했어요.');
}

/** 06 저장 (기기) — 완료 회차 확인은 서버 트리거와 같은 규칙(domain/status canWriteReview)으로 먼저 */
async function saveReviewLocal(input: SaveReviewInput): Promise<{ id: string }> {
  await ensureLocalReady();
  const rec = await readRow<any>('records', input.recordId);
  if (!rec || rec.deleted_at) throw new ApiError('not_found', '기록을 찾을 수 없어요.');
  const fields = normalizeDraft(input.draft);
  const row = { one_liner: fields.oneLiner, body: fields.body, has_spoiler: fields.hasSpoiler };
  const id = input.reviewId ?? newId();
  if (input.reviewId) {
    await localUpdate('reviews', id, row, { workId: rec.work_id });
  } else {
    if (!canWriteReview(rec.status)) {
      throw new ApiError('bad_request', '리뷰는 완료한 회차에만 쓸 수 있어요.');
    }
    await localInsert(
      'reviews',
      { id, record_id: input.recordId, hidden: false, ...row },
      rec.work_id,
    );
  }
  if (input.ratingChanged) {
    await localUpdate('records', input.recordId, { rating: input.draft.rating });
  }
  return { id };
}
