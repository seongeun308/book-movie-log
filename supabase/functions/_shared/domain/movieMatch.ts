// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 영화 출처 맞춰 보기 — TMDB ↔ KOBIS(영화진흥위원회).
 *   - 한국 TMDB 영화: KOBIS 에서 같은 영화를 찾아 한국어 배역명으로 (TMDB 는 "Kim Ki-taek" → KOBIS "기택")
 *   - KOBIS 영화: TMDB 에서 같은 영화를 찾아 감독·출연에 TMDB 인물 id (인물 상세 28 · W21 링크)
 * 틀리게 짝짓는 것보다 안 짝짓는 게 나음 — 제목 · 개봉 연도(±1) · 감독 이름이 모두 맞고 후보가 하나일 때만.
 * Edge Function(import-work)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만 (같은 폴더 import 만).
 */
import { normalizeTitle } from './edition.ts';
import { compactName } from './search.ts';
import { type CastMember, type CreatorEntry, hasHangul, isPersonId } from './workInfo.ts';

/** 한 사람 — 한국어 이름 + (있으면) 로마자 이름 ("BONG Joon-ho" · "Bong Joon-ho") */
export type MatchPerson = { name: string; nameEn?: string | null };

/** 같은 사람인지 — 한국어 이름끼리 또는 로마자 이름끼리 (공백·문장부호·대소문자 무시) */
export function samePersonName(a: MatchPerson, b: MatchPerson): boolean {
  const keys = (p: MatchPerson) =>
    [p.name, p.nameEn ?? ''].map(compactName).filter((k) => k.length > 0);
  const bs = new Set(keys(b));
  return keys(a).some((k) => bs.has(k));
}

/** 짝짓기 후보 한 편 */
export type MovieCandidate = {
  /** 한국어 제목 · 원제 · 영문 제목 등 (빈 값은 무시) */
  titles: readonly (string | null | undefined)[];
  /** 개봉(없으면 제작) 연도 */
  year: number | null;
  directors: readonly MatchPerson[];
};

/** 개봉 연도 허용 차 — 영화제 공개·국내 개봉·제작 연도가 한 해씩 어긋남 */
export const YEAR_TOLERANCE = 1;

/** "2019-05-30" · "20190530" · "2019" → 2019 */
export function yearOf(date: string | null | undefined): number | null {
  const m = /^(\d{4})/.exec((date ?? '').trim());
  const y = m ? Number(m[1]) : NaN;
  return y > 1800 ? y : null;
}

/** 제목 하나라도 같음 (판본 표시·괄호·문장부호 무시) */
export function sameTitle(a: MovieCandidate['titles'], b: MovieCandidate['titles']): boolean {
  const keys = (ts: MovieCandidate['titles']) =>
    ts.map((t) => normalizeTitle(t ?? '')).filter((k) => k.length > 0);
  const bs = new Set(keys(b));
  return keys(a).some((k) => bs.has(k));
}

/** 제목 · 연도(±1) — 감독을 보기 전 1차 거르기 (TMDB 검색 결과는 감독이 없어서) */
export function sameTitleAndYear(
  a: Pick<MovieCandidate, 'titles' | 'year'>,
  b: Pick<MovieCandidate, 'titles' | 'year'>,
): boolean {
  if (a.year === null || b.year === null) return false;
  return Math.abs(a.year - b.year) <= YEAR_TOLERANCE && sameTitle(a.titles, b.titles);
}

/** 같은 영화 — 제목 · 연도(±1) · 감독(한 명 이상 같은 이름). 감독을 모르면 짝짓지 않음 */
export function isSameMovie(a: MovieCandidate, b: MovieCandidate): boolean {
  if (!sameTitleAndYear(a, b) || !a.directors.length || !b.directors.length) return false;
  return a.directors.some((d) => b.directors.some((e) => samePersonName(d, e)));
}

/** 후보 중 같은 영화가 정확히 하나일 때만 그 후보 (둘 이상이면 모호해서 null) */
export function pickSameMovie<T extends MovieCandidate>(
  target: MovieCandidate,
  candidates: readonly T[],
): T | null {
  const hits = candidates.filter((c) => isSameMovie(target, c));
  return hits.length === 1 ? hits[0] : null;
}

/** 한국 영화 — TMDB 원어 ko 또는 제작국에 KR 이 있음 (KOBIS 로 한국어 배역명을 찾아 볼 영화) */
export function isKoreanMovie(m: {
  originalLanguage?: string | null;
  countries?: readonly (string | null | undefined)[];
}): boolean {
  return m.originalLanguage === 'ko' || (m.countries ?? []).includes('KR');
}

/** 이름이 맞는 사람이 정확히 하나일 때만 (동명이인이 둘이면 모름) */
function uniqueMatch<T extends MatchPerson>(p: MatchPerson, list: readonly T[]): T | null {
  const hits = list.filter((x) => samePersonName(p, x));
  return hits.length === 1 ? hits[0] : null;
}

/** KOBIS 출연 한 줄 (searchMovieInfo actors) */
export type KobisActor = { peopleNm: string; peopleNmEn?: string | null; cast?: string | null };

/**
 * 한국어 배역명 — 배역에 한글이 없는 출연자만, KOBIS 출연자와 이름이 하나로 맞고 KOBIS 배역이 있으면 바꿈.
 * 짝이 안 맞으면 기존 값 그대로.
 */
export function withKoreanCharacters(
  cast: readonly CastMember[],
  actors: readonly KobisActor[],
): CastMember[] {
  const people = actors.map((a) => ({
    name: a.peopleNm,
    nameEn: a.peopleNmEn ?? null,
    character: (a.cast ?? '').trim(),
  }));
  return cast.map((c) => {
    if (hasHangul(c.character)) return c;
    const hit = uniqueMatch({ name: c.name }, people);
    return hit?.character ? { ...c, character: hit.character } : c;
  });
}

/** TMDB 영화 credits 의 사람 한 명 (감독은 crew 중 Director) */
export type TmdbPersonRef = { id: number; name: string };

/**
 * KOBIS 영화의 감독·출연에 TMDB 인물 id — 같은 영화로 짝지은 TMDB credits 에서 이름이 하나로 맞는 사람만.
 * KOBIS 쪽 로마자 이름(names: 한국어 이름 → 로마자)이 있으면 같이 비교. 이미 id 가 있으면 그대로.
 */
export function linkTmdbPeople(
  work: { creators: readonly CreatorEntry[]; cast: readonly CastMember[] },
  tmdb: { directors: readonly TmdbPersonRef[]; cast: readonly TmdbPersonRef[] },
  names: ReadonlyMap<string, string> = new Map(),
): { creators: CreatorEntry[]; cast: CastMember[] } {
  const person = (name: string): MatchPerson => ({ name, nameEn: names.get(name) ?? null });
  const idOf = (name: string, list: readonly TmdbPersonRef[]) => {
    // 한 사람이 배역 여럿으로 두 번 나오기도 함 — id 로 하나만
    const byId = new Map(list.filter((p) => isPersonId(p.id)).map((p) => [p.id, p]));
    return uniqueMatch(person(name), [...byId.values()])?.id ?? null;
  };
  return {
    creators: work.creators.map((c) => {
      if (c.role !== 'director' || isPersonId(c.tmdbId)) return c;
      const id = idOf(c.name, tmdb.directors);
      return id ? { ...c, tmdbId: id } : c;
    }),
    cast: work.cast.map((c) => {
      if (isPersonId(c.tmdbId)) return c;
      const id = idOf(c.name, tmdb.cast);
      return id ? { ...c, tmdbId: id } : c;
    }),
  };
}
