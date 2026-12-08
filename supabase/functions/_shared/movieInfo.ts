// 작품 정보 받기 — import-work(가져오기 · 상세에서 한 번 채우기)와 refresh-works(주기 갱신)가 같이 씀.
// TMDB 영화 행 · 소개 · 출연진, KOBIS ↔ TMDB 맞춰 보기(domain/movieMatch), 책 저자 전거(LOD).
import { matchAuthorities, withAuthorities } from './domain/author.ts';
import { mapTmdbGenres } from './domain/genreMap.ts';
import {
  isKoreanMovie,
  linkTmdbPeople,
  type MovieCandidate,
  pickSameMovie,
  sameTitleAndYear,
  withKoreanCharacters,
  yearOf,
} from './domain/movieMatch.ts';
import { type CastMember, type CreatorEntry, pickCast, pickOverview } from './domain/workInfo.ts';
import { getKobisMovie, hasKobisKey, type KobisMovieInfo, searchKobisMovies } from './sources/kobis.ts';
import { lodCreatorsByIsbn } from './sources/lod.ts';
import {
  getTmdbMovie,
  hasTmdbToken,
  searchTmdbMovies,
  type TmdbDetails,
  tmdbDirectors,
  tmdbPoster,
} from './sources/tmdb.ts';

const now = () => new Date().toISOString();

export type WorkInfoPatch = {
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
export async function tmdbInfo(d: TmdbDetails): Promise<WorkInfoPatch> {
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

export async function tmdbOverview(d: TmdbDetails): Promise<string | null> {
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
export async function kobisKoreanCast(d: TmdbDetails, cast: CastMember[]): Promise<CastMember[] | null> {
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

export function kobisCast(actors: KobisMovieInfo['actors']): CastMember[] {
  return pickCast((actors ?? []).map((a) => ({ name: a.peopleNm, character: a.cast })));
}

/** TMDB 후보 상세를 받아 볼 최대 수 (제목 · 연도로 거른 뒤) */
const MAX_TMDB_CANDIDATES = 3;

/**
 * KOBIS 영화 → TMDB 에서 같은 영화(제목 · 연도 ±1 · 감독)를 찾아 감독·출연에 TMDB 인물 id.
 * 짝이 없으면 그대로(맞춰 본 것으로 남김), 외부 호출이 실패하면 null(다음에 다시).
 * 호출: TMDB 검색 1~2번(한국어 제목, 없으면 영문 제목) + 후보 상세 최대 3번(병렬)
 */
export async function linkKobisToTmdb(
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
export async function kobisPeople(info: KobisMovieInfo) {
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
 * 책 저자에 국립중앙도서관 전거번호(kac)를 붙인 creators — ISBN 으로 LOD 1회 (domain/author matchAuthorities).
 * LOD 가 실패·지연되면 null (저장은 그대로, 다음에 상세를 열 때 다시). 전거가 없으면 kac: null + 조회 시각을 남겨
 * 간격(30일부터 늘어남)이 지나면 다시 조회 — LOD 는 신간 반영이 몇 달 늦음 (domain/workInfo isKacRecheckDue)
 */
export async function withLodAuthorities(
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

/**
 * TMDB 상세 → works 행의 TMDB 값 전부 (출처 · id · 대표색 제외). 가져오기와 주기 갱신이 같은 모양으로 씀.
 * 대표색은 표지가 바뀔 때만 다시 뽑도록 부르는 쪽이 정함.
 */
export async function tmdbWorkFields(d: TmdbDetails) {
  return {
    title: d.title,
    original_title: d.original_title !== d.title ? d.original_title : null,
    release_date: d.release_date || null,
    creators: tmdbDirectors(d),
    genres: d.genres.map((g) => String(g.id)),
    common_genres: mapTmdbGenres(d.genres.map((g) => g.id)),
    cover_url: tmdbPoster(d.poster_path, 'w500'),
    runtime: d.runtime || null,
    country: d.production_countries[0]?.iso_3166_1 ?? null,
    ...(await tmdbInfo(d)),
    fetched_at: now(),
  };
}
