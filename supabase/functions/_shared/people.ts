// TMDB 인물 → people 행 — person(상세를 열 때 7일마다)과 refresh-works(TMDB 6개월 캐시 제한 안쪽 주기 갱신)가 같이 씀.
// 한국어 보강: TMDB 한국어 약력이 없으면 한국어 위키백과 요약, 출생지에 한글이 없으면 위키데이터 P19 의 한국어 이름
// (domain/person pickBiography · pickBirthplace). 위키 쪽이 실패·지연되면 TMDB 값 그대로.
// 호출: TMDB 2번(ko-KR 상세+작품 목록+외부 id, en-US 상세 — 병렬) + 필요할 때 위키 최대 4번.
import {
  isWikidataId,
  PERSON_CACHE_VERSION,
  pickActing,
  pickBiography,
  pickBirthplace,
  pickDirecting,
} from './domain/person.ts';
import { hasHangul } from './domain/workInfo.ts';
import { isNotFoundError } from './http.ts';
import { getTmdbPerson } from './sources/tmdbPeople.ts';
import { wikiPersonInfo } from './sources/wiki.ts';

export type PersonRow = {
  tmdb_id: number;
  name: string;
  original_name: string | null;
  profile_path: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for: string | null;
  biography: string | null;
  biography_source: string | null;
  birthplace_source: string | null;
  wiki_url: string | null;
  wikidata_id: string | null;
  directing: unknown;
  acting: unknown;
  fetched_at: string;
  cache_version: number;
};

export const PERSON_COLUMNS =
  'tmdb_id, name, original_name, profile_path, birthday, deathday, place_of_birth, known_for, biography, biography_source, birthplace_source, wiki_url, wikidata_id, directing, acting, fetched_at, cache_version';

/**
 * TMDB 에서 인물을 받아 저장할 행으로. TMDB 에 없거나(404) 성인 인물이면 'not_found',
 * 받기 실패(네트워크 · 5xx)면 null — 부르는 쪽이 캐시를 그대로 쓰거나 다음에 다시.
 */
export async function fetchPersonRow(tmdbId: number): Promise<PersonRow | 'not_found' | null> {
  let notFound = false;
  const [ko, en] = await Promise.all([
    getTmdbPerson(tmdbId, 'ko-KR').catch((e) => {
      if (isNotFoundError(e)) notFound = true;
      else console.warn('tmdb person', e);
      return null;
    }),
    getTmdbPerson(tmdbId, 'en-US').catch((e) => (console.warn('tmdb person en', e), null)),
  ]);
  if (!ko) return notFound ? 'not_found' : null;
  if (ko.adult) return 'not_found';

  const name = ko.name.trim() || en?.name.trim() || '';
  const enName = en?.name.trim() || null;
  const wikidataId = ko.external_ids?.wikidata_id;
  const qid = isWikidataId(wikidataId) ? wikidataId : null;
  const wiki = qid
    ? await wikiPersonInfo(qid, {
        needBio: !hasHangul(ko.biography),
        needBirthplace: !!ko.place_of_birth?.trim() && !hasHangul(ko.place_of_birth),
      })
    : null;
  const bio = pickBiography({ tmdbKo: ko.biography, wiki: wiki?.extract, tmdbEn: en?.biography });
  const place = pickBirthplace(ko.place_of_birth, wiki?.birthplaceKo);
  return {
    tmdb_id: tmdbId,
    name,
    original_name: enName && enName !== name ? enName : null,
    profile_path: ko.profile_path || null,
    birthday: ko.birthday || null,
    deathday: ko.deathday || null,
    place_of_birth: place?.text ?? null,
    birthplace_source: place?.source ?? null,
    known_for: ko.known_for_department || null,
    biography: bio?.text ?? null,
    biography_source: bio?.source ?? null,
    wiki_url: bio?.source === 'wikipedia' ? wiki?.wikiUrl ?? null : null,
    wikidata_id: qid,
    directing: pickDirecting(ko.movie_credits?.crew ?? []),
    acting: pickActing(ko.movie_credits?.cast ?? []),
    fetched_at: new Date().toISOString(),
    cache_version: PERSON_CACHE_VERSION,
  };
}
