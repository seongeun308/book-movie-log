// TMDB 원작 정보 — 영화 키워드("based on novel or book" …) · 크루(Novel 등) · 원작자의 다른 이름(한국어 표기).
// 고르는 규칙은 _shared/domain/workExtras.ts (원본 src/domain/workExtras.ts, Vitest).
import { fetchJson } from '../http.ts';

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

export type TmdbSourceInfo = {
  title: string;
  original_title: string;
  keywords?: { keywords?: { name: string }[] };
  credits?: { crew?: { id: number; job: string; name: string }[] };
};

/** 제목 · 원제 · 키워드 · 크루 (상세 1회) */
export function getTmdbSourceInfo(id: string): Promise<TmdbSourceInfo> {
  if (!/^\d+$/.test(id)) throw new Error('bad tmdb id');
  return get<TmdbSourceInfo>(`/movie/${id}`, { append_to_response: 'credits,keywords' });
}

/** 인물 이름 + 다른 이름들 (also_known_as — "Cho Nam-ju" → "조남주") */
export async function getTmdbPersonNames(id: number): Promise<string[]> {
  const p = await get<{ name?: string; also_known_as?: string[] }>(`/person/${id}`);
  return [p.name ?? '', ...(p.also_known_as ?? [])].filter(Boolean);
}
