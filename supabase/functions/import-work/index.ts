// 검색 결과를 고르면 상세를 받아 공유 캐시(works·editions)에 저장하고 id 를 돌려줌.
// 책: 카카오(ISBN 으로 다시 조회 — 제목·저자) + 국립중앙도서관(쪽수·판형·표지·KDC). 알라딘은 2026-10 종료.
// 영화: TMDB 상세(감독·장르·러닝타임) 또는 KOBIS 상세. 표지는 URL 만, 대표색만 뽑아 저장 (§12 #11).
// 작품 소개(책: 카카오 contents / 영화: TMDB overview, 한국어가 없으면 영어)·영화 주요 출연진도 같이 저장.
// refresh: 소개·출연진이 생기기 전에 저장된 작품을 상세에서 열 때 한 번 채움 (info_fetched_at 이 null 일 때),
//          TMDB 영화인데 감독·출연에 인물 id 가 없으면 한 번 더, 책 저자 전거가 없던 지 간격이 지나면 다시,
//          영화를 다른 출처와 아직 맞춰 보지 않았으면 한 번 (domain/workInfo needsInfoRefresh).
// 영화 출처 맞춰 보기 (domain/movieMatch, 제목 · 연도 ±1 · 감독이 맞고 후보가 하나일 때만):
//   한국 TMDB 영화 → KOBIS 로 한국어 배역명 / KOBIS 영화 → TMDB 와 짝지어 감독·출연에 TMDB 인물 id.
// 사용자 기록(records)은 여기서 만들지 않음 — 앱이 사용자 권한으로 만듦.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { adminClient, userClient } from '../_shared/clients.ts';
import {
  type EditionExtent,
  estimateThicknessMm,
  extentBackfill,
  parseBookSize,
} from '../_shared/domain/bookSize.ts';
import {
  canAttachEdition,
  isValidIsbn13,
  splitEditionLabel,
  workGroupKey,
} from '../_shared/domain/edition.ts';
import { mapKdc, mapKobisGenres, mapTmdbGenres } from '../_shared/domain/genreMap.ts';
import {
  isKoreanMovie,
  linkTmdbPeople,
  type MovieCandidate,
  pickSameMovie,
  sameTitleAndYear,
  withKoreanCharacters,
  yearOf,
} from '../_shared/domain/movieMatch.ts';
import { isMovieSourceId } from '../_shared/domain/search.ts';
import {
  type CastMember,
  type CreatorEntry,
  isTmdbMovieId,
  missingAuthority,
  needsCrossCheck,
  needsInfoRefresh,
  parseCast,
  parseCreators,
  pickCast,
  pickOverview,
} from '../_shared/domain/workInfo.ts';
import { matchAuthorities, withAuthorities } from '../_shared/domain/author.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { paletteFromUrl } from '../_shared/palette.ts';
import { findKakaoBookByIsbn, hasKakaoKey, kakaoDate } from '../_shared/sources/kakao.ts';
import {
  getKobisMovie,
  hasKobisKey,
  kobisDate,
  type KobisMovieInfo,
  searchKobisMovies,
} from '../_shared/sources/kobis.ts';
import { lodCreatorsByIsbn } from '../_shared/sources/lod.ts';
import { findNlBook, hasNlKey, nlDate, nlPageCount } from '../_shared/sources/nl.ts';
import {
  getTmdbMovie,
  hasTmdbToken,
  searchTmdbMovies,
  type TmdbDetails,
  tmdbDirectors,
  tmdbPoster,
} from '../_shared/sources/tmdb.ts';

type Body =
  | { type: 'movie'; source: 'tmdb' | 'kobis'; sourceId: string }
  | {
      type: 'book';
      isbn13: string;
      /** "다른 판본으로 다시 읽기" — 이미 있는 작품에 판본으로 붙임 */
      attachToWorkId?: string | null;
    }
  | { type: 'refresh'; workId: string };

export type ImportResult = { workId: string; editionId: string | null };
export type RefreshResult = { workId: string; updated: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(
  handle(async (req) => {
    const body = await readBody<Body>(req);
    const db = adminClient();
    if (body.type === 'movie') {
      // service role 로 출처를 그대로 저장하므로 tmdb·kobis 와 그 id 형식만 받음
      if (!isMovieSourceId(body.source, body.sourceId)) {
        throw new HttpError(400, 'bad_request', '영화 정보가 올바르지 않아요.');
      }
      return json(await importMovie(db, body.source, body.sourceId));
    }
    if (body.type === 'book')
      return json(await importBook(req, db, body.isbn13, body.attachToWorkId ?? null));
    if (body.type === 'refresh') {
      if (!UUID.test(body.workId ?? ''))
        throw new HttpError(400, 'bad_request', '작품이 올바르지 않아요.');
      return json(await refreshInfo(db, body.workId));
    }
    throw new HttpError(400, 'bad_request', '종류가 올바르지 않아요.');
  }),
);

const now = () => new Date().toISOString();

/** 대표색 없이 저장된 행(추출 실패·이전 버전)은 다시 고를 때 채움 */
async function backfillPalette(
  db: SupabaseClient,
  table: 'works' | 'editions',
  row: { id: string; cover_url: string | null; palette: string[] | null },
) {
  if (row.palette || !row.cover_url) return;
  const url = table === 'works' ? row.cover_url.replace('/w500/', '/w185/') : row.cover_url;
  const palette = await paletteFromUrl(url);
  if (!palette) return;
  const patch = table === 'editions' ? { palette, spine_color: palette[0] } : { palette };
  const { error } = await db.from(table).update(patch).eq('id', row.id);
  if (error) console.warn('backfill palette', error);
}

/** 쪽수 없이 저장된 판본(국립중앙도서관 키 전·조회 실패)은 다시 고를 때 쪽수·판형을 채움 */
async function backfillExtent(
  db: SupabaseClient,
  isbn13: string,
  row: { id: string } & EditionExtent,
) {
  if (row.page_count != null || !hasNlKey()) return;
  const nl = await findNlBook(isbn13).catch((e) => (console.warn('nl', e), null));
  if (!nl) return;
  const patch = extentBackfill(row, {
    pageCount: nlPageCount(nl.PAGE),
    ...parseBookSize(nl.BOOK_SIZE),
  });
  if (!patch) return;
  const { error } = await db.from('editions').update(patch).eq('id', row.id);
  if (error) console.warn('backfill extent', error);
}

type WorkInfoPatch = {
  overview: string | null;
  cast_members: CastMember[];
  info_fetched_at: string;
  /** TMDB 는 감독도 인물 id 와 함께 다시 씀 */
  creators?: CreatorEntry[];
  /** 다른 영화 출처와 맞춰 본 시각 — 맞춰 보기가 실패(외부 호출 오류)하면 넣지 않음 */
  cross_checked_at?: string;
};

/**
 * TMDB 소개(한국어 → 없으면 영어 한 번 더) · 출연진(인물 id 포함).
 * 한국 영화면 KOBIS 로 한국어 배역명 (KOBIS 2번 — 영화 목록 검색 · 상세)
 */
async function tmdbInfo(d: TmdbDetails): Promise<WorkInfoPatch> {
  const korean = isKoreanMovie({
    originalLanguage: d.original_language,
    countries: d.production_countries.map((c) => c.iso_3166_1),
  });
  const cast = pickCast(d.credits?.cast ?? []);
  const [overview, koreanCast] = await Promise.all([
    tmdbOverview(d),
    korean ? kobisKoreanCast(d, cast) : null,
  ]);
  return {
    overview,
    cast_members: koreanCast ?? cast,
    info_fetched_at: now(),
    ...(koreanCast ? { cross_checked_at: now() } : {}),
  };
}

async function tmdbOverview(d: TmdbDetails): Promise<string | null> {
  const ko = pickOverview(d.overview);
  if (ko) return ko;
  const en = await getTmdbMovie(String(d.id), { language: 'en-US' }).catch(
    (e) => (console.warn('tmdb en', e), null),
  );
  return pickOverview(en?.overview);
}

/**
 * 한국 TMDB 영화 → KOBIS 에서 같은 영화(제목 · 연도 ±1 · 감독)를 찾아 한국어 배역명.
 * 짝이 없으면 출연진 그대로(맞춰 본 것으로 남김), 외부 호출이 실패하면 null(다음에 다시)
 */
async function kobisKoreanCast(d: TmdbDetails, cast: CastMember[]): Promise<CastMember[] | null> {
  if (!hasKobisKey()) return null;
  try {
    const target: MovieCandidate = {
      titles: [d.title, d.original_title],
      year: yearOf(d.release_date),
      directors: tmdbDirectors(d).map((c) => ({ name: c.name })),
    };
    const list = await searchKobisMovies(d.title);
    const hit = pickSameMovie(
      target,
      list.map((m) => ({
        movieCd: m.movieCd,
        titles: [m.movieNm, m.movieNmEn],
        year: yearOf(m.openDt) ?? yearOf(m.prdtYear),
        directors: m.directors.map((p) => ({ name: p.peopleNm })),
      })),
    );
    if (!hit) return cast;
    const info = await getKobisMovie(hit.movieCd);
    return withKoreanCharacters(cast, info?.actors ?? []);
  } catch (e) {
    console.warn('kobis cross check', e);
    return null;
  }
}

function kobisCast(actors: KobisMovieInfo['actors']): CastMember[] {
  return pickCast((actors ?? []).map((a) => ({ name: a.peopleNm, character: a.cast })));
}

/** TMDB 후보 상세를 받아 볼 최대 수 (제목 · 연도로 거른 뒤) */
const MAX_TMDB_CANDIDATES = 3;

/**
 * KOBIS 영화 → TMDB 에서 같은 영화(제목 · 연도 ±1 · 감독)를 찾아 감독·출연에 TMDB 인물 id.
 * 짝이 없으면 그대로(맞춰 본 것으로 남김), 외부 호출이 실패하면 null(다음에 다시).
 * 호출: TMDB 검색 1~2번(한국어 제목, 없으면 영문 제목) + 후보 상세 최대 3번(병렬)
 */
async function linkKobisToTmdb(
  info: KobisMovieInfo,
  work: { creators: CreatorEntry[]; cast: CastMember[] },
): Promise<{ creators: CreatorEntry[]; cast: CastMember[] } | null> {
  if (!hasTmdbToken()) return null;
  const target: MovieCandidate = {
    titles: [info.movieNm, info.movieNmEn],
    year: yearOf(info.openDt) ?? yearOf(info.prdtYear),
    directors: info.directors.map((p) => ({ name: p.peopleNm, nameEn: p.peopleNmEn ?? null })),
  };
  if (target.year === null || !target.directors.length) return work;
  try {
    const prefilter = async (query: string) =>
      (await searchTmdbMovies(query)).filter((m) =>
        sameTitleAndYear(target, {
          titles: [m.title, m.original_title],
          year: yearOf(m.release_date),
        }),
      );
    let found = await prefilter(info.movieNm.trim());
    if (!found.length && info.movieNmEn.trim()) found = await prefilter(info.movieNmEn.trim());
    if (!found.length) return work;
    const details = await Promise.all(
      found.slice(0, MAX_TMDB_CANDIDATES).map((m) => getTmdbMovie(String(m.id))),
    );
    const hit = pickSameMovie(
      target,
      details.map((d) => ({
        d,
        titles: [d.title, d.original_title],
        year: yearOf(d.release_date),
        directors: tmdbDirectors(d).map((c) => ({ name: c.name })),
      })),
    );
    if (!hit) return work;
    const names = new Map<string, string>();
    for (const p of [...info.directors, ...(info.actors ?? [])])
      if (p.peopleNmEn) names.set(p.peopleNm, p.peopleNmEn);
    return linkTmdbPeople(
      work,
      {
        directors: (hit.d.credits?.crew ?? []).filter((c) => c.job === 'Director'),
        cast: hit.d.credits?.cast ?? [],
      },
      names,
    );
  } catch (e) {
    console.warn('tmdb cross check', e);
    return null;
  }
}

/** KOBIS 상세 → 감독 · 출연진, TMDB 와 짝지어 인물 id 까지 (맞춰 보기가 실패하면 cross_checked_at 없이) */
async function kobisPeople(info: KobisMovieInfo) {
  const base = {
    creators: info.directors.map((p): CreatorEntry => ({ role: 'director', name: p.peopleNm })),
    cast: kobisCast(info.actors),
  };
  const linked = await linkKobisToTmdb(info, base);
  return {
    creators: (linked ?? base).creators,
    cast_members: (linked ?? base).cast,
    ...(linked ? { cross_checked_at: now() } : {}),
  };
}

/**
 * 소개·출연진(·인물 id)이 생기기 전에 저장된 작품 — 한 작품에 한 번만 외부 API 를 부름.
 * 판단은 앱과 같은 needsInfoRefresh: TMDB 로 다시 받으면 감독·출연을 모두 id 가 있는 값으로 바꾸므로 다시 걸리지 않음.
 * 외부 호출이 실패하면 고치지 않아 다음에 다시 열 때 재시도.
 */
async function refreshInfo(db: SupabaseClient, workId: string): Promise<RefreshResult> {
  const { data: work } = await db
    .from('works')
    .select('id, type, source, source_id, country, info_fetched_at, cross_checked_at, creators, cast_members')
    .eq('id', workId)
    .maybeSingle();
  if (!work) throw new HttpError(404, 'not_found', '작품을 찾을 수 없어요.');
  const target = {
    source: work.source,
    sourceId: work.source_id,
    infoFetchedAt: work.info_fetched_at,
    country: work.country,
    crossCheckedAt: work.cross_checked_at,
    creators: parseCreators(work.creators),
    cast: parseCast(work.cast_members),
  };
  const today = new Date();
  if (!work.source_id || !needsInfoRefresh(target, today)) return { workId, updated: false };

  let patch: Partial<WorkInfoPatch> | null = null;
  if (work.source === 'tmdb' && !isTmdbMovieId(work.source_id)) {
    // 형식이 틀린 id(옛 데이터·샘플)는 받을 수 없음 — 받아 본 것으로 두어 다시 묻지 않음
    patch = { overview: null, cast_members: [], info_fetched_at: now() };
  } else if (work.source === 'tmdb' && hasTmdbToken()) {
    const d = await getTmdbMovie(work.source_id).catch((e) => (console.warn('tmdb', e), null));
    if (d) patch = { ...(await tmdbInfo(d)), creators: tmdbDirectors(d) };
  } else if (work.source === 'kobis' && hasKobisKey()) {
    const d = await getKobisMovie(work.source_id).catch((e) => (console.warn('kobis', e), null));
    if (d) {
      // 소개·출연진은 받아 본 적이 있으면 그대로 두고, 맞춰 보기만 할 때도 감독·출연은 KOBIS 값 + 인물 id 로
      const people = needsCrossCheck(target)
        ? await kobisPeople(d)
        : { cast_members: kobisCast(d.actors) };
      patch = { overview: null, ...people, info_fetched_at: now() };
    }
  } else if (work.source === 'kakao') {
    const isbn13 = work.source_id;
    const [k, creators] = await Promise.all([
      !work.info_fetched_at && hasKakaoKey()
        ? findKakaoBookByIsbn(isbn13).catch((e) => (console.warn('kakao', e), undefined))
        : undefined,
      missingAuthority(target, today) ? withLodAuthorities(isbn13, target.creators, today) : null,
    ]);
    // 카카오에 더 이상 없는 책(null)도 받아 본 것으로 — 매번 다시 묻지 않게
    const info =
      k !== undefined
        ? { overview: pickOverview(k?.contents), cast_members: [], info_fetched_at: now() }
        : {};
    if (k !== undefined || creators) patch = { ...info, ...(creators ? { creators } : {}) };
  }
  if (!patch) return { workId, updated: false };
  // 동시에 두 번 열려도 한 번만 — 읽었을 때와 같은 info_fetched_at 일 때만 고침
  const update = db.from('works').update(patch).eq('id', workId);
  const { error } = await (work.info_fetched_at
    ? update.eq('info_fetched_at', work.info_fetched_at)
    : update.is('info_fetched_at', null));
  if (error) throw error;
  return { workId, updated: true };
}

/**
 * 책 저자에 국립중앙도서관 전거번호(kac)를 붙인 creators — ISBN 으로 LOD 1회 (domain/author matchAuthorities).
 * LOD 가 실패·지연되면 null (저장은 그대로, 다음에 상세를 열 때 다시). 전거가 없으면 kac: null + 조회 시각을 남겨
 * 간격(30일부터 늘어남)이 지나면 다시 조회 — LOD 는 신간 반영이 몇 달 늦음 (domain/workInfo isKacRecheckDue)
 */
async function withLodAuthorities(
  isbn13: string,
  creators: CreatorEntry[],
  today: Date,
): Promise<CreatorEntry[] | null> {
  const lod = await lodCreatorsByIsbn(isbn13).catch((e) => (console.warn('lod', e), null));
  if (!lod) return null;
  const names = (role: string) => creators.filter((c) => c.role === role).map((c) => c.name);
  return withAuthorities(
    creators,
    matchAuthorities(names('author'), names('translator'), lod),
    today,
  );
}

/** unique 충돌(동시에 같은 작품을 등록) — 이미 저장된 행을 다시 읽음 */
const isUniqueViolation = (e: { code?: string } | null) => e?.code === '23505';

async function importMovie(
  db: SupabaseClient,
  source: 'tmdb' | 'kobis',
  sourceId: string,
): Promise<ImportResult> {
  const existing = await db
    .from('works')
    .select('id, cover_url, palette')
    .eq('source', source)
    .eq('source_id', sourceId)
    .maybeSingle();
  if (existing.data) {
    await backfillPalette(db, 'works', existing.data);
    return { workId: existing.data.id, editionId: null };
  }

  let row: Record<string, unknown>;
  if (source === 'tmdb') {
    if (!hasTmdbToken())
      throw new HttpError(503, 'source_unavailable', '영화 정보를 불러올 수 없어요.');
    const d = await getTmdbMovie(sourceId).catch(() => {
      throw new HttpError(502, 'source_failed', '영화 정보를 불러오지 못했어요.');
    });
    const coverUrl = tmdbPoster(d.poster_path, 'w500');
    row = {
      type: 'movie',
      source,
      source_id: sourceId,
      title: d.title,
      original_title: d.original_title !== d.title ? d.original_title : null,
      release_date: d.release_date || null,
      creators: tmdbDirectors(d),
      genres: d.genres.map((g) => String(g.id)),
      common_genres: mapTmdbGenres(d.genres.map((g) => g.id)),
      cover_url: coverUrl,
      palette: await paletteFromUrl(tmdbPoster(d.poster_path, 'w185')),
      runtime: d.runtime || null,
      country: d.production_countries[0]?.iso_3166_1 ?? null,
      ...(await tmdbInfo(d)),
      fetched_at: now(),
    };
  } else {
    if (!hasKobisKey())
      throw new HttpError(503, 'source_unavailable', '영화 정보를 불러올 수 없어요.');
    const d = await getKobisMovie(sourceId).catch(() => null);
    if (!d) throw new HttpError(502, 'source_failed', '영화 정보를 불러오지 못했어요.');
    const runtime = Number(d.showTm);
    row = {
      type: 'movie',
      source,
      source_id: sourceId,
      title: d.movieNm.trim(),
      original_title: d.movieNmEn.trim() || null,
      release_date: kobisDate(d.openDt),
      genres: d.genres.map((g) => g.genreNm),
      common_genres: mapKobisGenres(d.genres.map((g) => g.genreNm)),
      cover_url: null,
      palette: null,
      runtime: runtime > 0 ? runtime : null,
      country: d.nations[0]?.nationNm ?? null,
      overview: null,
      ...(await kobisPeople(d)),
      info_fetched_at: now(),
      fetched_at: now(),
    };
  }

  const inserted = await db.from('works').insert(row).select('id').single();
  if (inserted.data) return { workId: inserted.data.id, editionId: null };
  if (isUniqueViolation(inserted.error)) return importMovie(db, source, sourceId);
  throw inserted.error;
}

async function importBook(
  req: Request,
  db: SupabaseClient,
  isbn13: string,
  attachToWorkId: string | null,
): Promise<ImportResult> {
  if (!isValidIsbn13(isbn13 ?? ''))
    throw new HttpError(400, 'bad_request', 'ISBN 이 올바르지 않아요.');

  // 이미 있는 판본 — 판본은 작품 하나에만 속하므로 attach 요청은 무시하고 기존 작품을 돌려줌
  const existing = await db
    .from('editions')
    .select('id, work_id, cover_url, palette, page_count, height_mm, width_mm, thickness_mm')
    .eq('isbn13', isbn13)
    .maybeSingle();
  if (existing.data) {
    await backfillPalette(db, 'editions', existing.data);
    await backfillExtent(db, isbn13, existing.data);
    return { workId: existing.data.work_id, editionId: existing.data.id };
  }

  if (!hasKakaoKey()) throw new HttpError(503, 'source_unavailable', '책 정보를 불러올 수 없어요.');
  const kakao = await findKakaoBookByIsbn(isbn13).catch(() => {
    throw new HttpError(502, 'source_failed', '책 정보를 불러오지 못했어요.');
  });
  if (!kakao) throw new HttpError(404, 'not_found', '이 ISBN 의 책을 찾지 못했어요.');
  const creators: CreatorEntry[] = [
    ...kakao.authors.map((name) => ({ role: 'author', name })),
    ...kakao.translators.map((name) => ({ role: 'translator', name })),
  ];
  // 저자 전거는 새 작품일 때만 쓰지만 국립중앙도서관 서지와 같이 기다리도록 미리 시작 (실패해도 가져오기는 계속)
  const authorities = attachToWorkId ? null : withLodAuthorities(isbn13, creators, new Date());
  const nl = hasNlKey()
    ? await findNlBook(isbn13).catch((e) => (console.warn('nl', e), null))
    : null;

  const { title, editionLabel } = splitEditionLabel(kakao.title);
  const coverUrl = nl?.TITLE_URL || kakao.thumbnail || null;
  const palette = await paletteFromUrl(coverUrl);
  const size = parseBookSize(nl?.BOOK_SIZE);
  const pageCount = nlPageCount(nl?.PAGE);
  const publishedDate = kakaoDate(kakao.datetime) ?? nlDate(nl?.PUBLISH_PREDATE);

  const groupKey = workGroupKey(kakao.title, kakao.authors);
  let workId = attachToWorkId;
  if (workId) {
    // 판본은 공유 캐시 — 엉뚱한 작품에 붙으면 이 ISBN 을 고르는 모든 사용자가 그 작품으로 감.
    // 사용자 권한(RLS)으로: 보이는 작품이고, 같은 책(묶기 키)의 공유 작품이고, 본인 기록이 있는지
    const user = userClient(req);
    const [{ data: work }, { count }] = await Promise.all([
      user.from('works').select('type, created_by, normalized_key').eq('id', workId).maybeSingle(),
      user
        .from('records')
        .select('id', { count: 'exact', head: true })
        .eq('work_id', workId)
        .is('deleted_at', null),
    ]);
    if (!work) throw new HttpError(404, 'not_found', '붙일 작품을 찾지 못했어요.');
    const target = {
      type: work.type,
      createdBy: work.created_by,
      normalizedKey: work.normalized_key,
    };
    if (!count || !canAttachEdition(target, groupKey)) {
      throw new HttpError(
        409,
        'cannot_attach',
        '이 작품에는 판본을 붙일 수 없어요. 별개의 책으로 추가해 주세요.',
      );
    }
  } else {
    const work = {
      type: 'book',
      source: 'kakao',
      source_id: isbn13, // 작품을 처음 만든 판본의 ISBN
      title,
      release_date: publishedDate,
      normalized_key: groupKey,
      creators: (await authorities) ?? creators,
      genres: nl?.KDC ? [nl.KDC] : [],
      common_genres: mapKdc(nl?.KDC),
      overview: pickOverview(kakao.contents),
      info_fetched_at: now(),
      fetched_at: now(),
    };
    const inserted = await db.from('works').insert(work).select('id').single();
    if (inserted.data) workId = inserted.data.id;
    else if (isUniqueViolation(inserted.error)) {
      const again = await db
        .from('works')
        .select('id')
        .eq('source', 'kakao')
        .eq('source_id', isbn13)
        .single();
      workId = again.data?.id ?? null;
    } else throw inserted.error;
  }
  if (!workId) throw new HttpError(500, 'internal', '작품을 저장하지 못했어요.');

  const edition = {
    work_id: workId,
    source: nl ? 'nl' : 'kakao',
    source_id: isbn13,
    isbn13,
    edition_label: editionLabel,
    publisher: kakao.publisher || nl?.PUBLISHER || null,
    published_date: publishedDate,
    translator: kakao.translators.join(', ') || null,
    cover_url: coverUrl,
    palette,
    spine_color: palette?.[0] ?? null,
    page_count: pageCount,
    height_mm: size.heightMm,
    width_mm: size.widthMm,
    thickness_mm: estimateThicknessMm(pageCount),
    fetched_at: now(),
  };
  const inserted = await db.from('editions').insert(edition).select('id').single();
  if (inserted.data) return { workId, editionId: inserted.data.id };
  if (isUniqueViolation(inserted.error)) {
    const again = await db.from('editions').select('id, work_id').eq('isbn13', isbn13).single();
    if (again.data) return { workId: again.data.work_id, editionId: again.data.id };
  }
  throw inserted.error;
}
