import type { BookFormatId } from '@/domain/bookSize';
import { BOOK_FORMATS, estimateThicknessMm } from '@/domain/bookSize';
import { workGroupKey } from '@/domain/edition';
import type { CommonGenre } from '@/domain/genre';
import type { SearchResponse, SearchScope } from '@/domain/search';
import type { WorkType } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';

/** 03 검색 — search Edge Function (외부 API + 내 기록 표시) */
export async function searchWorks(query: string, scope: SearchScope): Promise<SearchResponse> {
  const { data, error } = await getSupabase().functions.invoke<SearchResponse>('search', {
    body: { query, scope },
  });
  if (error) throw await toApiError(error);
  return data ?? { items: [], failedSources: [] };
}

export type ImportInput =
  | { type: 'movie'; source: 'tmdb' | 'kobis'; sourceId: string }
  | { type: 'book'; isbn13: string; attachToWorkId?: string | null };

export type ImportResult = { workId: string; editionId: string | null };

/** 검색 결과를 공유 캐시(works·editions)에 저장 — import-work Edge Function */
export async function importWork(input: ImportInput): Promise<ImportResult> {
  const { data, error } = await getSupabase().functions.invoke<ImportResult>('import-work', {
    body: input,
  });
  if (error) throw await toApiError(error);
  if (!data) throw new ApiError('internal', '작품을 저장하지 못했어요.');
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
  if (input.type === 'movie') return { workId, editionId: null };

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
  return { workId, editionId };
}
