import type { CoverOverride } from '@/domain/cover';
import type { CommonGenre } from '@/domain/genre';
import type { IsoDate, RecordState, RecordStatus, WorkType } from '@/domain/types';
import { type BasedOnBook, parseBasedOn } from '@/domain/workExtras';
import { type CastMember, parseCast, parseCreators } from '@/domain/workInfo';
import { getSupabase } from '@/lib/supabase';

import { fetchCoverOverrides, localCoverOverrides } from './covers';
import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRow, readRows } from './local/db';
import { cacheWork, ensureLocalReady } from './local/sync';

/**
 * tmdbId: TMDB 감독 인물 id — 인물 상세(28 · W21) 링크.
 * kac: 책 저자 전거번호(국립중앙도서관) — 저자 상세 링크. null 은 조회했지만 없음, 없으면 아직 조회 전
 */
export type Creator = {
  role: 'director' | 'author' | 'translator' | string;
  name: string;
  tmdbId?: number;
  kac?: string | null;
};

export type WorkInfo = {
  id: string;
  type: WorkType;
  source: string;
  sourceId: string | null;
  title: string;
  originalTitle: string | null;
  releaseDate: IsoDate | null;
  creators: Creator[];
  commonGenres: CommonGenre[];
  coverUrl: string | null;
  palette: string[] | null;
  runtime: number | null;
  country: string | null;
  /** 작품 소개 (책: 카카오 / 영화: TMDB) */
  overview: string | null;
  /** 영화 주요 출연진 (creators 와 따로) */
  cast: CastMember[];
  /** 소개·출연진을 받아 본 시각 — null 이면 상세를 열 때 채움 (domain/workInfo needsInfoRefresh) */
  infoFetchedAt: string | null;
  /** 다른 영화 출처(TMDB ↔ KOBIS)와 맞춰 본 시각 — null 이면 상세를 열 때 한 번 (domain/workInfo needsCrossCheck) */
  crossCheckedAt: string | null;
  /** 책 목차 (국립중앙도서관) — 줄마다 한 항목, 앞 공백 두 칸이면 하위 항목 (domain/workExtras tocLines) */
  toc: string | null;
  /** 영화 원작 책 (TMDB 원작자 + 카카오, 확실할 때만) */
  basedOn: BasedOnBook[];
  /** 목차·원작 책을 받아 본 시각 — null 이거나 30일이 지났으면 상세를 열 때 다시 (domain/workExtras needsExtras) */
  extrasFetchedAt: string | null;
};

export type EditionDetail = {
  id: string;
  isbn13: string | null;
  editionLabel: string | null;
  publisher: string | null;
  publishedDate: IsoDate | null;
  translator: string | null;
  coverUrl: string | null;
  palette: string[] | null;
  pageCount: number | null;
};

export type RoundRecord = RecordState & {
  status: RecordStatus;
  createdAt: string;
  /** 관람 · 독서 방식 (domain/medium) — 모르는 값이면 화면에서 null 로 봄 */
  medium: string | null;
  tags: string[];
  /** 책 진행률 — 지금 읽고 있는 쪽 (domain/progress) */
  currentPage: number | null;
};

export type WorkDetail = {
  work: WorkInfo;
  editions: EditionDetail[];
  /** 살아 있는 회차, 회차 번호 오름차순 */
  records: RoundRecord[];
  /** 내가 바꿔 둔 표지 (작품·판본별) */
  covers: CoverOverride[];
};

// DB 행 → 도메인 타입 변환 지점
function toWork(r: any): WorkInfo {
  return {
    id: r.id,
    type: r.type,
    source: r.source,
    sourceId: r.source_id,
    title: r.title,
    originalTitle: r.original_title,
    releaseDate: r.release_date,
    creators: parseCreators(r.creators),
    commonGenres: r.common_genres ?? [],
    coverUrl: r.cover_url,
    palette: r.palette,
    runtime: r.runtime,
    country: r.country,
    overview: r.overview ?? null,
    cast: parseCast(r.cast_members),
    infoFetchedAt: r.info_fetched_at ?? null,
    crossCheckedAt: r.cross_checked_at ?? null,
    toc: r.toc ?? null,
    basedOn: parseBasedOn(r.based_on),
    extrasFetchedAt: r.extras_fetched_at ?? null,
  };
}

function toEdition(r: any): EditionDetail {
  return {
    id: r.id,
    isbn13: r.isbn13,
    editionLabel: r.edition_label,
    publisher: r.publisher,
    publishedDate: r.published_date,
    translator: r.translator,
    coverUrl: r.cover_url,
    palette: r.palette,
    pageCount: r.page_count,
  };
}

function toRecord(r: any): RoundRecord {
  return {
    id: r.id,
    workId: r.work_id,
    editionId: r.edition_id,
    round: r.round,
    status: r.status,
    plannedDate: r.planned_date,
    startedDate: r.started_date,
    finishedDate: r.finished_date,
    rating: r.rating === null ? null : Number(r.rating),
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
    medium: r.medium ?? null,
    tags: r.tags ?? [],
    currentPage: r.current_page ?? null,
  };
}

/** 04 작품 상세 — 작품 · 판본 · 내 회차(RLS: 본인 것만) */
export async function fetchWorkDetail(workId: string): Promise<WorkDetail> {
  if (LOCAL_DB_ENABLED) return fetchWorkDetailLocal(workId);
  const supabase = getSupabase();
  const [work, editions, records] = await Promise.all([
    supabase.from('works').select('*').eq('id', workId).maybeSingle(),
    supabase.from('editions').select('*').eq('work_id', workId).order('published_date'),
    supabase
      .from('records')
      .select('*')
      .eq('work_id', workId)
      .is('deleted_at', null)
      .order('round'),
  ]);
  if (work.error || editions.error || records.error) {
    throw new ApiError('internal', '작품 정보를 불러오지 못했어요.');
  }
  if (!work.data) throw new ApiError('not_found', '작품을 찾을 수 없어요.');
  const editionList = (editions.data ?? []).map(toEdition);
  // 표지 오버라이드를 못 받아도 상세는 보여 줌 (원래 표지)
  const covers = await fetchCoverOverrides(
    workId,
    editionList.map((e) => e.id),
  ).catch(() => []);
  return {
    work: toWork(work.data),
    editions: editionList,
    records: (records.data ?? []).map(toRecord),
    covers,
  };
}

/** 기기 로컬 DB 에서 — 작품이 아직 없으면(방금 다른 기기에서 기록 등) 한 번 받아 봄 */
async function fetchWorkDetailLocal(workId: string): Promise<WorkDetail> {
  await ensureLocalReady();
  let work = await readRow('works', workId);
  if (!work) {
    await cacheWork(workId).catch(() => undefined);
    work = await readRow('works', workId);
  }
  if (!work) throw new ApiError('not_found', '작품을 찾을 수 없어요.');
  const [editions, records] = await Promise.all([
    readRows<any>('editions', workId),
    readRows<any>('records', workId),
  ]);
  const editionList = editions
    .sort((a, b) => (a.published_date ?? '\uffff').localeCompare(b.published_date ?? '\uffff'))
    .map(toEdition);
  const covers = await localCoverOverrides(
    workId,
    editionList.map((e) => e.id),
  ).catch(() => []);
  return {
    work: toWork(work),
    editions: editionList,
    records: records
      .filter((r) => !r.deleted_at)
      .sort((a, b) => a.round - b.round)
      .map(toRecord),
    covers,
  };
}
