// KOBIS(영화진흥위원회) Open API — TMDB 에 없는 국내 독립영화 보완. 포스터 없음 → 기본 포스터
import { fetchJson } from '../http.ts';

const BASE = 'https://kobis.or.kr/kobisopenapi/webservice/rest/movie';

export type KobisMovie = {
  movieCd: string;
  movieNm: string;
  movieNmEn: string;
  openDt: string; // YYYYMMDD 또는 ''
  prdtYear: string;
  genreAlt: string; // "드라마,멜로/로맨스"
  directors: { peopleNm: string }[];
};

export type KobisMovieInfo = {
  movieCd: string;
  movieNm: string;
  movieNmEn: string;
  showTm: string;
  openDt: string;
  prdtYear: string;
  nations: { nationNm: string }[];
  genres: { genreNm: string }[];
  directors: { peopleNm: string; peopleNmEn?: string }[];
  /** 출연 — cast 는 배역명(없으면 ''), peopleNmEn 은 로마자 이름("SONG Kang-ho") */
  actors?: { peopleNm: string; peopleNmEn?: string; cast: string }[];
};

export const hasKobisKey = () => Boolean(Deno.env.get('KOBIS_API_KEY'));

export async function searchKobisMovies(query: string): Promise<KobisMovie[]> {
  const qs = new URLSearchParams({
    key: Deno.env.get('KOBIS_API_KEY')!,
    movieNm: query,
    itemPerPage: '10',
  });
  const data = await fetchJson<{ movieListResult?: { movieList: KobisMovie[] } }>(
    `${BASE}/searchMovieList.json?${qs}`,
  );
  // 성인물은 검색 결과에서 뺌
  return (data.movieListResult?.movieList ?? []).filter((m) => !m.genreAlt.includes('성인물'));
}

export async function getKobisMovie(movieCd: string): Promise<KobisMovieInfo | null> {
  const qs = new URLSearchParams({ key: Deno.env.get('KOBIS_API_KEY')!, movieCd });
  const data = await fetchJson<{ movieInfoResult?: { movieInfo: KobisMovieInfo } }>(
    `${BASE}/searchMovieInfo.json?${qs}`,
  );
  return data.movieInfoResult?.movieInfo ?? null;
}

/** "20240115" → "2024-01-15", 없으면 제작연도 1월 1일은 만들지 않고 null */
export function kobisDate(openDt: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(openDt ?? '');
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
