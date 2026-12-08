// TMDB v3 — 인증은 API Read Access Token (Bearer). 표시 의무: About/Credits 에 TMDB 고지 (README 참고)
import { type CreatorEntry, pickDirectors } from '../domain/workInfo.ts';
import { fetchJson } from '../http.ts';

const BASE = 'https://api.themoviedb.org/3';
export const TMDB_IMAGE = 'https://image.tmdb.org/t/p';

export type TmdbMovie = {
  id: number;
  title: string;
  original_title: string;
  release_date: string;
  poster_path: string | null;
  genre_ids: number[];
};

export type TmdbDetails = {
  id: number;
  title: string;
  original_title: string;
  release_date: string;
  poster_path: string | null;
  runtime: number | null;
  genres: { id: number; name: string }[];
  production_countries: { iso_3166_1: string; name: string }[];
  /** 원어 (ISO 639-1, 'ko' …) — 한국 영화면 KOBIS 로 한국어 배역명 */
  original_language?: string | null;
  /** 줄거리 — 요청 언어로 번역이 없으면 빈 문자열 */
  overview?: string | null;
  credits?: {
    crew: { id: number; job: string; name: string }[];
    cast?: { id: number; name: string; character: string | null; order: number }[];
  };
};

export const hasTmdbToken = () => Boolean(Deno.env.get('TMDB_READ_TOKEN'));

function get<T>(path: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ language: 'ko-KR', ...params });
  return fetchJson<T>(`${BASE}${path}?${qs}`, {
    headers: {
      Authorization: `Bearer ${Deno.env.get('TMDB_READ_TOKEN')}`,
      accept: 'application/json',
    },
  });
}

export async function searchTmdbMovies(query: string): Promise<TmdbMovie[]> {
  const data = await get<{ results: TmdbMovie[] }>('/search/movie', {
    query,
    region: 'KR',
    include_adult: 'false',
  });
  return data.results;
}

/** 상세 + 감독·출연진. language 를 주면 그 언어로(한국어 줄거리가 없을 때 'en-US' 로 다시 받기) — 그때는 credits 없이 */
export function getTmdbMovie(id: string, opts: { language?: string } = {}): Promise<TmdbDetails> {
  if (!/^\d+$/.test(id)) throw new Error('bad tmdb id');
  if (opts.language) return get<TmdbDetails>(`/movie/${id}`, { language: opts.language });
  return get<TmdbDetails>(`/movie/${id}`, { append_to_response: 'credits' });
}

export function tmdbPoster(path: string | null, size: 'w185' | 'w342' | 'w500' = 'w500') {
  return path ? `${TMDB_IMAGE}/${size}${path}` : null;
}

/** 감독 — creators 항목 {role, name, tmdbId} (domain/workInfo pickDirectors) */
export function tmdbDirectors(d: TmdbDetails): CreatorEntry[] {
  return pickDirectors(d.credits?.crew ?? []);
}

export type TmdbImage = {
  file_path: string;
  iso_639_1: string | null;
  width: number;
  height: number;
  vote_average: number;
  vote_count: number;
};

/** 포스터 목록 — 한국어·영어·글자 없는 포스터 (표지 바꾸기, PLANNING §4.1) */
export async function getTmdbPosters(id: string): Promise<TmdbImage[]> {
  if (!/^\d+$/.test(id)) throw new Error('bad tmdb id');
  const qs = new URLSearchParams({ include_image_language: 'ko,en,null' });
  const data = await fetchJson<{ posters: TmdbImage[] }>(`${BASE}/movie/${id}/images?${qs}`, {
    headers: {
      Authorization: `Bearer ${Deno.env.get('TMDB_READ_TOKEN')}`,
      accept: 'application/json',
    },
  });
  return data.posters ?? [];
}
