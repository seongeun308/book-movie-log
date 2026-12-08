// TMDB 인물로 영화 찾기 — "봉준호" → 감독작, "송강호" → 출연작 (03 검색).
// 고르는 규칙은 _shared/domain/search.ts (원본 src/domain/search.ts, Vitest).
import {
  isSelfAppearance,
  orderPersonCredits,
  pickPeople,
  type PersonCandidate,
  type PersonCredit,
} from '../domain/search.ts';
import { fetchJson } from '../http.ts';
import type { TmdbMovie } from './tmdb.ts';

const BASE = 'https://api.themoviedb.org/3';

function get<T>(path: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ language: 'ko-KR', ...params });
  return fetchJson<T>(`${BASE}${path}?${qs}`, {
    headers: {
      Authorization: `Bearer ${Deno.env.get('TMDB_READ_TOKEN')}`,
      accept: 'application/json',
    },
  });
}

type PersonResult = {
  id: number;
  name: string;
  original_name: string;
  popularity: number;
  known_for_department: string;
  adult: boolean;
};

type CreditMovie = TmdbMovie & { adult?: boolean; popularity: number };
type MovieCredits = {
  cast: (CreditMovie & { character: string | null })[];
  crew: (CreditMovie & { job: string })[];
};

export type PersonMovie = {
  movie: TmdbMovie;
  role: PersonCredit['role'];
  person: string;
  personOriginal: string;
};

/**
 * 검색어와 이름이 맞는 인물(최대 2명)을 찾고, 그 사람의 감독작·출연작을 돌려줌.
 * 호출: 인물 검색 1번 + 인물마다 영화 목록 1번 (병렬).
 */
export async function searchTmdbPersonMovies(
  query: string,
): Promise<{ topPopularity: number | null; movies: PersonMovie[] }> {
  const { results } = await get<{ results: PersonResult[] }>('/search/person', {
    query,
    include_adult: 'false',
  });
  const people = pickPeople(
    results
      .filter((p) => !p.adult)
      .map((p): PersonCandidate => ({
        id: p.id,
        name: p.name,
        originalName: p.original_name,
        popularity: p.popularity,
        department: p.known_for_department,
      })),
    query,
  );

  const lists = await Promise.all(
    people.map(async (p) => {
      const { cast, crew } = await get<MovieCredits>(`/person/${p.id}/movie_credits`);
      const byId = new Map<number, CreditMovie>();
      const credits: PersonCredit[] = [];
      for (const c of crew) {
        if (c.adult || c.job !== 'Director') continue;
        byId.set(c.id, c);
        credits.push({ id: c.id, role: 'director', popularity: c.popularity });
      }
      for (const c of cast) {
        if (c.adult || isSelfAppearance(c.character)) continue;
        byId.set(c.id, byId.get(c.id) ?? c);
        credits.push({ id: c.id, role: 'cast', popularity: c.popularity });
      }
      return orderPersonCredits(credits, p.department).map((c) => ({
        movie: byId.get(c.id)!,
        role: c.role,
        person: p.name,
        personOriginal: p.originalName,
      }));
    }),
  );
  return { topPopularity: people[0]?.popularity ?? null, movies: lists.flat() };
}
