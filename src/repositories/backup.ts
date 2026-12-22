import type {
  BackupData,
  BackupEdition,
  BackupQuote,
  BackupRecord,
  BackupReview,
  BackupWork,
} from '@/domain/backup';
import { isMissingTable } from '@/domain/sync';
import { getSupabase } from '@/lib/supabase';

import { ApiError, isNetworkError, offlineOnlyError } from './errors';
import { fetchAllPages } from './workList';

const FAIL = '백업할 기록을 불러오지 못했어요.';

/**
 * 백업 · 내보내기 — 내 회차 · 리뷰 · 문장 카드 · 목표 · 찜(삭제 제외)과 그에 걸린 작품 · 판본.
 * 작품·판본은 공유 캐시라 내 기록이 가리키는 것만 id 로 받음.
 */
export async function fetchBackupData(): Promise<BackupData> {
  const supabase = getSupabase();
  const [records, reviews, quotes, goals, favorites] = await Promise.all([
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('records')
          .select(
            'id, work_id, edition_id, round, status, planned_date, started_date, finished_date, rating, medium, tags, created_at, updated_at',
          )
          .is('deleted_at', null)
          .order('id')
          .range(a, b),
      FAIL,
    ),
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('reviews')
          .select(
            'id, record_id, one_liner, body, has_spoiler, hidden, created_at, updated_at, records!inner(deleted_at)',
          )
          .is('deleted_at', null)
          .is('records.deleted_at', null)
          .order('id')
          .range(a, b),
      FAIL,
    ),
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('quote_cards')
          .select(
            'id, work_id, record_id, text, page, timecode, character, memo, created_at, updated_at',
          )
          .is('deleted_at', null)
          .order('id')
          .range(a, b),
      FAIL,
    ),
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('goals')
          .select('id, year, month, type, target')
          .is('deleted_at', null)
          .order('id')
          .range(a, b),
      FAIL,
    ),
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('favorites')
          .select('id, work_id, edition_id, favorited_at')
          .is('deleted_at', null)
          .order('id')
          .range(a, b)
          // 서버에 찜 테이블이 아직 없으면(마이그레이션 전) 찜 없이 백업
          .then((r) => (isMissingTable(r.error) ? { data: [], error: null } : r)),
      FAIL,
    ),
  ]);

  const workIds = [...new Set([...records, ...quotes, ...favorites].map((r) => r.work_id))];
  const editionIds = [
    ...new Set([...records, ...favorites].map((r) => r.edition_id).filter(Boolean)),
  ] as string[];
  const [works, editions] = await Promise.all([
    fetchByIds(
      'works',
      'id, type, title, original_title, creators, release_date, common_genres, runtime, country, source, source_id',
      workIds,
    ),
    fetchByIds(
      'editions',
      'id, work_id, isbn13, edition_label, publisher, published_date, translator, page_count',
      editionIds,
    ),
  ]);

  return {
    works: works.map((w): BackupWork => ({
      id: w.id,
      type: w.type,
      title: w.title,
      originalTitle: w.original_title,
      creators: Array.isArray(w.creators)
        ? w.creators.filter((c: any) => typeof c?.name === 'string')
        : [],
      releaseDate: w.release_date,
      genres: w.common_genres ?? [],
      runtime: w.runtime,
      country: w.country,
      source: w.source,
      sourceId: w.source_id,
    })),
    editions: editions.map((e): BackupEdition => ({
      id: e.id,
      workId: e.work_id,
      isbn13: e.isbn13,
      editionLabel: e.edition_label,
      publisher: e.publisher,
      publishedDate: e.published_date,
      translator: e.translator,
      pageCount: e.page_count,
    })),
    records: records.map((r): BackupRecord => ({
      id: r.id,
      workId: r.work_id,
      editionId: r.edition_id,
      round: r.round,
      status: r.status,
      plannedDate: r.planned_date,
      startedDate: r.started_date,
      finishedDate: r.finished_date,
      rating: r.rating === null ? null : Number(r.rating),
      medium: r.medium,
      tags: r.tags ?? [],
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
    reviews: reviews.map((r): BackupReview => ({
      id: r.id,
      recordId: r.record_id,
      oneLiner: r.one_liner,
      body: r.body,
      hasSpoiler: r.has_spoiler,
      hidden: r.hidden,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
    quotes: quotes.map((q): BackupQuote => ({
      id: q.id,
      workId: q.work_id,
      recordId: q.record_id,
      text: q.text,
      page: q.page,
      timecode: q.timecode,
      character: q.character,
      memo: q.memo,
      createdAt: q.created_at,
      updatedAt: q.updated_at,
    })),
    goals: goals.map((g) => ({
      year: g.year,
      month: g.month ?? null,
      type: g.type,
      target: g.target,
    })),
    favorites: favorites.map((f) => ({
      workId: f.work_id,
      editionId: f.edition_id,
      favoritedAt: f.favorited_at,
    })),
  };
}

/** id 목록으로 나눠 받기 — URL 길이 한도 때문에 100개씩 */
async function fetchByIds(table: 'works' | 'editions', columns: string, ids: string[]) {
  const supabase = getSupabase();
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .in('id', ids.slice(i, i + 100));
    if (error && isNetworkError(error)) throw offlineOnlyError();
    if (error) throw new ApiError('internal', FAIL);
    out.push(...(data ?? []));
  }
  return out;
}
