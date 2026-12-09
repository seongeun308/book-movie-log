// TMDB 인물로 영화 찾기 — "봉준호" → 감독작, "송강호" → 출연작 (03 검색).
// 고르는 규칙은 _shared/domain/search.ts (원본 src/domain/search.ts, Vitest).
import {
  isSelfAppearance,
  orderPersonCredits,
  pickPeople,
  type PersonCandidate,
  type PersonCredit,
} from '../domain/search.ts';
import type { RawPersonCredit } from '../domain/person.ts';
import { fetchJson } from '../http.ts';
import type { TmdbMovie } from './tmdb.ts';

const BASE = 'https://api.themoviedb.org/3';

function get<T>(path: string, params: Record<string, string> = {}, signal?: AbortSignal) {
  const qs = new URLSearchParams({ language: 'ko-KR', ...params });
  return fetchJson<T>(`${BASE}${path}?${qs}`, {
    headers: {
      Authorization: `Bearer ${Deno.env.get('TMDB_READ_TOKEN')}`,
      accept: 'application/json',
    },
    signal,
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
  personId: number;
};

/** 검색에 덧붙이는 인물 결과의 시간 제한 (두 단계 합) — 넘으면 인물 결과 없이 응답 (03 검색) */
export const PERSON_SEARCH_TIMEOUT_MS = 1500;

/**
 * 검색어와 이름이 맞는 인물(최대 2명)을 찾고, 그 사람의 감독작·출연작을 돌려줌.
 * 호출: 인물 검색 1번 + 인물마다 영화 목록 1번 (병렬). 두 단계를 합쳐 timeoutMs 안에 끝나지 않으면 오류.
 */
export async function searchTmdbPersonMovies(
  query: string,
  timeoutMs = PERSON_SEARCH_TIMEOUT_MS,
): Promise<{ topPopularity: number | null; movies: PersonMovie[] }> {
  const signal = AbortSignal.timeout(timeoutMs);
  const { results } = await get<{ results: PersonResult[] }>(
    '/search/person',
    { query, include_adult: 'false' },
    signal,
  );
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
      const { cast, crew } = await get<MovieCredits>(`/person/${p.id}/movie_credits`, {}, signal);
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
        personId: p.id,
      }));
    }),
  );
  return { topPopularity: people[0]?.popularity ?? null, movies: lists.flat() };
}

// ───────────────────────── 인물 상세 (28 · W21) ─────────────────────────

export type TmdbPersonDetails = {
  id: number;
  name: string;
  biography: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string | null;
  adult?: boolean;
  /** append_to_response=movie_credits 일 때만 */
  movie_credits?: { cast: RawPersonCredit[]; crew: RawPersonCredit[] };
  /** append_to_response=external_ids 일 때만 — 위키데이터로 한국어 약력·출생지를 찾음 */
  external_ids?: { wikidata_id?: string | null };
};

/**
 * 인물 상세. 한국어(ko-KR)는 작품 목록·외부 id(위키데이터)까지 한 번에, 영어(en-US)는 영어 이름·약력 대체용으로 상세만.
 * TMDB 상세에는 original_name 이 없어서 영어 이름을 원어 이름으로 씀.
 */
export function getTmdbPerson(id: number, language: 'ko-KR' | 'en-US'): Promise<TmdbPersonDetails> {
  if (!Number.isInteger(id) || id <= 0) throw new Error('bad tmdb person id');
  return get<TmdbPersonDetails>(
    `/person/${id}`,
    language === 'ko-KR' ? { append_to_response: 'movie_credits,external_ids' } : { language },
  );
}
