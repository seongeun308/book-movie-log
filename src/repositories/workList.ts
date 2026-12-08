import { resolveCover, type CoverOverride } from '@/domain/cover';
import { summarizeWorks } from '@/domain/sync';
import { roundStatusDate, type WorkListItem } from '@/domain/workList';
import { getSupabase } from '@/lib/supabase';

import { localCoverOverrides, signCoverPhotos, toOverride } from './covers';
import { ApiError, isNetworkError, offlineOnlyError } from './errors';
import { LOCAL_DB_ENABLED, readRows } from './local/db';
import { ensureLocalReady } from './local/sync';

/** PostgREST 한 번에 최대 행 수 (supabase/config.jsonc api.max_rows) */
const PAGE = 1000;

const SUMMARY_COLUMNS = `work_id, type, latest_record_id, latest_round, status, rating, edition_id,
  planned_date, started_date, finished_date, first_recorded_at, round_count, review_count, quote_count,
  works(title, original_title, release_date, creators, common_genres, cover_url, palette),
  editions(publisher, published_date, cover_url, palette, spine_color, page_count, height_mm, thickness_mm)`;

/** max_rows 를 넘는 결과를 페이지로 나눠 모두 받음 (순서가 고정되도록 order 필수) */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  message: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    // 온라인 전용(통계 · 백업 · 웹) 을 오프라인에서 부르면 "연결되면 볼 수 있어요"
    if (error && isNetworkError(error as { message?: string })) throw offlineOnlyError();
    if (error) throw new ApiError('internal', message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

type RoundRow = {
  id: string;
  current_page: number | null;
  work_id: string;
  status: WorkListItem['status'];
  planned_date: string | null;
  started_date: string | null;
  finished_date: string | null;
  updated_at: string;
  tags: string[] | null;
};

/**
 * 08 리스트 — 내 작품 전부(작품당 1행, v_work_summary) + 회차별 날짜 + 바꿔 둔 표지.
 * 개인 기록 규모라 한 번에 받아 두고 필터·정렬·개수는 화면에서 계산 (domain/workList).
 */
export async function fetchWorkList(): Promise<WorkListItem[]> {
  if (LOCAL_DB_ENABLED) {
    const { summaries, rounds } = await localSummaries();
    const overrides = await localCoverOverrides().catch(() => [] as CoverOverride[]);
    return buildWorkList(summaries, rounds, overrides);
  }
  const supabase = getSupabase();
  const [summaries, rounds, overrides] = await Promise.all([
    fetchAllPages<any>(
      (from, to) =>
        supabase.from('v_work_summary').select(SUMMARY_COLUMNS).order('work_id').range(from, to),
      '기록 목록을 불러오지 못했어요.',
    ),
    fetchAllPages<RoundRow>(
      (from, to) =>
        supabase
          .from('records')
          .select(
            'id, work_id, status, planned_date, started_date, finished_date, updated_at, tags, current_page',
          )
          .is('deleted_at', null)
          .order('id')
          .range(from, to),
      '기록 목록을 불러오지 못했어요.',
    ),
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  return buildWorkList(summaries, rounds, overrides);
}

/**
 * 기기 로컬 DB 로 v_work_summary 와 같은 행을 만듦 (domain/sync summarizeWorks) — 작품 · 판본 조인까지.
 * 08 리스트 · 검색의 "이미 기록됨" 표시가 함께 씀
 */
export async function localSummaries(): Promise<{ summaries: any[]; rounds: RoundRow[] }> {
  await ensureLocalReady();
  const [records, reviews, quotes, works, editions] = await Promise.all([
    readRows<any>('records'),
    readRows<any>('reviews'),
    readRows<any>('quote_cards'),
    readRows<any>('works'),
    readRows<any>('editions'),
  ]);
  const workById = new Map(works.map((w) => [w.id as string, w]));
  const editionById = new Map(editions.map((e) => [e.id as string, e]));
  const summaries = summarizeWorks(records, reviews, quotes, workById).map((s) => ({
    ...s,
    works: workById.get(s.work_id) ?? null,
    editions: s.edition_id ? (editionById.get(s.edition_id) ?? null) : null,
  }));
  return { summaries, rounds: records.filter((r) => !r.deleted_at) };
}

function buildWorkList(
  summaries: any[],
  rounds: RoundRow[],
  overrides: CoverOverride[],
): WorkListItem[] {
  const roundsByWork = new Map<
    string,
    { dates: string[]; lastActivityAt: string; tags: Set<string> }
  >();
  for (const r of rounds) {
    const cur = roundsByWork.get(r.work_id) ?? {
      dates: [],
      lastActivityAt: r.updated_at,
      tags: new Set<string>(),
    };
    for (const t of r.tags ?? []) cur.tags.add(t);
    const date = roundStatusDate({
      status: r.status,
      plannedDate: r.planned_date,
      startedDate: r.started_date,
      finishedDate: r.finished_date,
    });
    if (date) cur.dates.push(date);
    if (r.updated_at > cur.lastActivityAt) cur.lastActivityAt = r.updated_at;
    roundsByWork.set(r.work_id, cur);
  }

  // 최신 회차의 현재 페이지 (진행률) — v_work_summary 의 latest_record_id 로 찾음
  const currentPageById = new Map(rounds.map((r) => [r.id, r.current_page]));

  const byEdition = new Map<string, CoverOverride>();
  const byWork = new Map<string, CoverOverride>();
  for (const o of overrides) {
    if (o.editionId) byEdition.set(o.editionId, o);
    else if (o.workId) byWork.set(o.workId, o);
  }

  return summaries.map((s): WorkListItem => {
    const w = s.works ?? {};
    const e = s.editions;
    const isBook = s.type === 'book';
    // 책은 판본에, 영화는 작품에 건 표지 (domain/cover coverTarget)
    const override = isBook && s.edition_id ? byEdition.get(s.edition_id) : byWork.get(s.work_id);
    const cover = resolveCover(override, e?.cover_url, w.cover_url);
    const creators: string[] = (Array.isArray(w.creators) ? w.creators : [])
      .filter((c: any) => c?.role !== 'translator' && typeof c?.name === 'string')
      .map((c: any) => c.name);
    const status = s.status as WorkListItem['status'];
    const extra = roundsByWork.get(s.work_id);
    return {
      workId: s.work_id,
      type: s.type,
      title: w.title ?? '',
      originalTitle: w.original_title ?? null,
      creators,
      publisher: isBook ? (e?.publisher ?? null) : null,
      genres: w.common_genres ?? [],
      releaseDate: (isBook ? e?.published_date : null) ?? w.release_date ?? null,
      coverUrl: cover.uri,
      coverCacheKey: cover.cacheKey,
      palette: e?.palette ?? w.palette ?? null,
      editionId: isBook ? (s.edition_id ?? null) : null,
      // 책등 (11 책장 · W5) — 최신 회차 판본 기준, 판본이 없으면 크기는 기본값·색은 표지/장르
      spine: isBook
        ? {
            heightMm: e?.height_mm ?? null,
            thicknessMm: e?.thickness_mm ?? null,
            pageCount: e?.page_count ?? null,
            editionColor: e?.spine_color ?? null,
            overrideColor: override?.spineColor ?? null,
            photoUrl: override?.spinePhotoUrl ?? null,
            photoCacheKey: override?.spinePhotoPath ?? null,
          }
        : null,
      latestRecordId: s.latest_record_id,
      latestRound: s.latest_round,
      currentPage: isBook ? (currentPageById.get(s.latest_record_id) ?? null) : null,
      pageCount: isBook ? (e?.page_count ?? null) : null,
      status,
      rating: s.rating === null ? null : Number(s.rating),
      statusDate: roundStatusDate({
        status,
        plannedDate: s.planned_date,
        startedDate: s.started_date,
        finishedDate: s.finished_date,
      }),
      roundCount: s.round_count,
      reviewCount: s.review_count,
      quoteCount: s.quote_count,
      firstRecordedAt: s.first_recorded_at,
      lastActivityAt: extra?.lastActivityAt ?? s.first_recorded_at,
      roundDates: extra?.dates ?? [],
      tags: extra ? [...extra.tags] : [],
    };
  });
}

/** 내가 바꿔 둔 표지 전부 (사진은 서명 URL 까지) */
export async function fetchMyCoverOverrides(): Promise<CoverOverride[]> {
  if (LOCAL_DB_ENABLED) return localCoverOverrides();
  const { data, error } = await getSupabase()
    .from('user_cover_overrides')
    .select(
      'id, work_id, edition_id, cover_image_path, tmdb_poster_path, spine_color, spine_image_path',
    )
    .is('deleted_at', null);
  if (error) throw new ApiError('internal', '표지 정보를 불러오지 못했어요.');
  return signCoverPhotos((data ?? []).map(toOverride));
}

export type RecordSearchKind = 'title' | 'review' | 'quote';

/**
 * 내 기록 텍스트 검색 — 제목·리뷰·문장 (search_my_records, pg_trgm).
 * 작품 id → 어디서 찾았는지. 서버에 함수가 아직 없으면(마이그레이션 전) null → 화면이 제목만으로 거름.
 */
export async function searchMyRecords(
  query: string,
): Promise<Map<string, RecordSearchKind[]> | null> {
  const { data, error } = await getSupabase().rpc('search_my_records', { q: query });
  if (error?.code === 'PGRST202' || error?.code === '42883') return null;
  // 오프라인(이번 범위: 온라인 전용) — 화면은 null 이면 제목만으로 거름
  if (error && isNetworkError(error)) return null;
  if (error) throw new ApiError('internal', '검색하지 못했어요.');
  return new Map(
    ((data ?? []) as { work_id: string; matched: RecordSearchKind[] }[]).map((r) => [
      r.work_id,
      r.matched,
    ]),
  );
}
