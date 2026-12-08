import type { AuthorResponse } from '@/domain/author';
import type { MineWork, PersonResponse } from '@/domain/person';
import { parseCast, parseCreators } from '@/domain/workInfo';
import { roundStatusDate } from '@/domain/workList';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';
import { LOCAL_DB_ENABLED } from './local/db';
import { fetchAllPages, localSummaries } from './workList';

/** 28 · W21 영화 인물 상세 — person Edge Function (TMDB 인물 공유 캐시 + 작품 목록에 내 기록) */
export async function fetchPerson(tmdbId: number): Promise<PersonResponse> {
  const { data, error } = await getSupabase().functions.invoke<PersonResponse>('person', {
    body: { tmdbId },
  });
  if (error) throw await toApiError(error);
  if (!data) throw new ApiError('internal', '인물 정보를 불러오지 못했어요.');
  return data;
}

/** 28 · W21 2차 책 저자 상세 — author Edge Function (전거면 국립중앙도서관 LOD 공유 캐시, 아니면 이름으로 카카오) */
export async function fetchAuthor(ref: {
  kac: string | null;
  name: string | null;
}): Promise<AuthorResponse> {
  const { data, error } = await getSupabase().functions.invoke<AuthorResponse>('author', {
    body: ref.kac ? { kac: ref.kac, name: ref.name } : { name: ref.name },
  });
  if (error) throw await toApiError(error);
  if (!data) throw new ApiError('internal', '저자 정보를 불러오지 못했어요.');
  return data;
}

const MINE_COLUMNS = `work_id, type, status, rating, planned_date, started_date, finished_date,
  works(title, source, source_id, creators, cast_members)`;

/**
 * 인물 상세 MY — 내가 기록한 영화(또는 책) 전부(작품당 1행, v_work_summary). 어느 인물 작품인지는 화면에서 계산 (domain/person).
 * 앱은 기기 로컬 DB 에서 (오프라인에서도 MY 가 보이게)
 */
export async function fetchMyWorks(type: 'movie' | 'book'): Promise<MineWork[]> {
  const rows = LOCAL_DB_ENABLED
    ? (await localSummaries()).summaries.filter((s) => s.type === type)
    : await fetchAllPages<any>(
        (from, to) =>
          getSupabase()
            .from('v_work_summary')
            .select(MINE_COLUMNS)
            .eq('type', type)
            .order('work_id')
            .range(from, to),
        '내 기록을 불러오지 못했어요.',
      );
  return rows.flatMap((r): MineWork[] => {
    const w = r.works;
    if (!w) return [];
    return [
      {
        workId: r.work_id,
        title: w.title,
        source: w.source,
        sourceId: w.source_id ?? null,
        creators: parseCreators(w.creators),
        cast: parseCast(w.cast_members),
        status: r.status,
        rating: r.rating === null || r.rating === undefined ? null : Number(r.rating),
        date: roundStatusDate({
          status: r.status,
          plannedDate: r.planned_date,
          startedDate: r.started_date,
          finishedDate: r.finished_date,
        }),
      },
    ];
  });
}
