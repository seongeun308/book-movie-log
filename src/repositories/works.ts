import type { BookFormatId } from '@/domain/bookSize';
import { BOOK_FORMATS, estimateThicknessMm } from '@/domain/bookSize';
import { workGroupKey } from '@/domain/edition';
import type { CommonGenre } from '@/domain/genre';
import type { ExtentRequest, SearchExtent, SearchResponse, SearchScope } from '@/domain/search';
import type { WorkType } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';
import { LOCAL_DB_ENABLED } from './local/db';
import { cacheWork } from './local/sync';
import { localSummaries } from './workList';

/** 03 검색 — search Edge Function (외부 API + 내 기록 표시). 앱은 늘 'all' 로 묻고 범위는 화면에서 거름 */
export async function searchWorks(
  query: string,
  scope: SearchScope = 'all',
): Promise<SearchResponse> {
  const { data, error } = await getSupabase().functions.invoke<SearchResponse>('search', {
    body: { query, scope },
  });
  if (error) throw await toApiError(error);
  return data ?? { items: [], failedSources: [] };
}

/** 검색 함수 미리 깨우기 — 빈 검색어는 외부 API 를 부르지 않고 바로 빈 결과. 실패해도 무시 */
export async function warmUpSearch(): Promise<void> {
  await getSupabase()
    .functions.invoke('search', { body: { query: '' } })
    .catch(() => undefined);
}

/** W10 카드의 쪽수 · 러닝타임 — search-extents Edge Function (키 → 값) */
export async function fetchSearchExtents(
  items: ExtentRequest[],
): Promise<Record<string, SearchExtent>> {
  if (!items.length) return {};
  const { data, error } = await getSupabase().functions.invoke<{
    extents: Record<string, SearchExtent>;
  }>('search-extents', { body: { items } });
  if (error) throw await toApiError(error);
  return data?.extents ?? {};
}

export type ImportInput =
  | { type: 'movie'; source: 'tmdb' | 'kobis'; sourceId: string }
  | { type: 'book'; isbn13: string; attachToWorkId?: string | null };

export type ImportResult = { workId: string; editionId: string | null };

/**
 * 소개·출연진이 생기기 전에 저장된 작품을 채움 — import-work refresh (서버가 작품당 한 번만 외부 API 호출).
 * 기기 로컬 DB 는 서버가 이미 채운 작품이라도 예전에 받은 행(새 컬럼 없음)일 수 있으므로 늘 다시 받아 둠.
 * 돌려주는 값: 상세를 다시 읽어야 하는지
 */
export async function refreshWorkInfo(workId: string): Promise<boolean> {
  const { data, error } = await getSupabase().functions.invoke<{ updated: boolean }>(
    'import-work',
    { body: { type: 'refresh', workId } },
  );
  if (error) throw await toApiError(error);
  if (LOCAL_DB_ENABLED) {
    await cacheWork(workId).catch(() => undefined);
    return true;
  }
  return !!data?.updated;
}

/**
 * 책 목차 · 영화 원작 책을 채움 — work-extras (서버가 작품당 30일에 한 번만 외부 API 호출).
 * 돌려주는 값: 상세를 다시 읽어야 하는지
 */
export async function refreshWorkExtras(workId: string): Promise<boolean> {
  const { data, error } = await getSupabase().functions.invoke<{ updated: boolean }>(
    'work-extras',
    { body: { workId } },
  );
  if (error) throw await toApiError(error);
  // 기기 로컬 DB 는 서버가 이미 채운 작품이라도 예전에 받은 행(새 컬럼 없음)일 수 있어 늘 다시 받아 둠
  if (LOCAL_DB_ENABLED) {
    await cacheWork(workId).catch(() => undefined);
    return true;
  }
  return !!data?.updated;
}

/** 검색 결과를 공유 캐시(works·editions)에 저장 — import-work Edge Function */
export async function importWork(input: ImportInput): Promise<ImportResult> {
  const { data, error } = await getSupabase().functions.invoke<ImportResult>('import-work', {
    body: input,
  });
  if (error) throw await toApiError(error);
  if (!data) throw new ApiError('internal', '작품을 저장하지 못했어요.');
  // 바로 이어지는 기록 쓰기 · 상세 화면이 기기 로컬 DB 를 읽으므로 받아 둠
  await cacheWork(data.workId).catch(() => undefined);
  return data;
}

export type ManualWorkInput = {
  type: WorkType;
  title: string;
  creator: string | null;
  publisher: string | null;
  year: number | null;
  genres: CommonGenre[];
  /** 책 */
  pageCount: number | null;
  format: BookFormatId | null;
  /** 영화 */
  runtime: number | null;
  country: string | null;
};

/**
 * 15 직접 등록 — 만든 사용자에게만 보이는 작품(+책이면 판본). RLS: source='manual', created_by=본인.
 * TODO(M2 후속): 표지 사진 업로드(압축) + 사진에서 책등 색 추출
 */
export async function createManualWork(input: ManualWorkInput): Promise<ImportResult> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new ApiError('internal', '로그인이 필요해요.');

  const workId = newId();
  const creators = input.creator
    ? [{ role: input.type === 'movie' ? 'director' : 'author', name: input.creator }]
    : [];
  const { error } = await supabase.from('works').insert({
    id: workId,
    type: input.type,
    source: 'manual',
    title: input.title,
    release_date: input.year ? `${input.year}-01-01` : null,
    normalized_key:
      input.type === 'book'
        ? workGroupKey(input.title, input.creator ? [input.creator] : [])
        : null,
    creators,
    common_genres: input.genres.length ? input.genres : ['etc'],
    runtime: input.type === 'movie' ? input.runtime : null,
    country: input.type === 'movie' ? input.country : null,
    created_by: userId,
  });
  if (error) throw new ApiError('internal', '작품을 저장하지 못했어요.');
  if (input.type === 'movie') {
    await cacheWork(workId).catch(() => undefined);
    return { workId, editionId: null };
  }

  const format = BOOK_FORMATS.find((f) => f.id === input.format);
  const editionId = newId();
  const ed = await supabase.from('editions').insert({
    id: editionId,
    work_id: workId,
    source: 'manual',
    publisher: input.publisher,
    published_date: input.year ? `${input.year}-01-01` : null,
    page_count: input.pageCount,
    height_mm: format?.heightMm ?? null,
    width_mm: format?.widthMm ?? null,
    thickness_mm: estimateThicknessMm(input.pageCount),
    created_by: userId,
  });
  if (ed.error) throw new ApiError('internal', '책 정보를 저장하지 못했어요.');
  await cacheWork(workId).catch(() => undefined);
  return { workId, editionId };
}

/** 검색 결과의 "이미 기록했어요 · N회 · ★평점" (W10) — 작품당 1행 요약 */
export type RecordedSummary = { workId: string; roundCount: number; rating: number | null };

export async function fetchRecordedSummaries(workIds: string[]): Promise<RecordedSummary[]> {
  if (!workIds.length) return [];
  if (LOCAL_DB_ENABLED) {
    const wanted = new Set(workIds);
    const { summaries } = await localSummaries();
    return summaries
      .filter((s) => wanted.has(s.work_id))
      .map((s) => ({ workId: s.work_id, roundCount: s.round_count, rating: s.rating }));
  }
  const { data, error } = await getSupabase()
    .from('v_work_summary')
    .select('work_id, round_count, rating')
    .in('work_id', workIds);
  if (error) throw new ApiError('internal', '기록 요약을 불러오지 못했어요.');
  return (data ?? []).map((r: any) => ({
    workId: r.work_id,
    roundCount: r.round_count,
    rating: r.rating === null ? null : Number(r.rating),
  }));
}
