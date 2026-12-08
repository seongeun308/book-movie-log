// 28 · W21 영화 인물 상세 — TMDB 인물(머리 · 약력 · 연출작 · 출연작)을 공유 캐시(people)에서 주고,
// 없거나 7일이 지났거나 예전 버전이면 TMDB 에서 다시 받아 저장(_shared/people.ts — refresh-works 와 같이 씀).
// 작품 목록에는 호출한 사용자의 기록(상태 배지)을 붙임.
// 호출: 캐시가 오래됐을 때만 TMDB 2번 + 필요할 때 위키 최대 4번.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { adminClient } from '../_shared/clients.ts';
import {
  infoSources,
  isPersonStale,
  parsePersonCredits,
  type PersonCredit,
  type PersonProfile,
  type PersonResponse,
  type PersonWork,
} from '../_shared/domain/person.ts';
import { isPersonId } from '../_shared/domain/workInfo.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { fetchPersonRow, PERSON_COLUMNS, type PersonRow } from '../_shared/people.ts';
import { attachRecords } from '../_shared/records.ts';
import { hasTmdbToken, tmdbPoster } from '../_shared/sources/tmdb.ts';

type Body = { tmdbId?: unknown };

Deno.serve(
  handle(async (req) => {
    const { tmdbId } = await readBody<Body>(req);
    if (!isPersonId(tmdbId))
      throw new HttpError(400, 'bad_request', '인물 정보가 올바르지 않아요.');
    const row = await loadPerson(adminClient(), tmdbId);
    const [directing, acting] = await Promise.all([
      attachRecords(req, parsePersonCredits(row.directing).map(toWork)),
      attachRecords(req, parsePersonCredits(row.acting).map(toWork)),
    ]);
    return json({ person: toProfile(row), directing, acting } satisfies PersonResponse);
  }),
);

/** 캐시가 있고 7일이 안 지났으면 그대로, 아니면 TMDB 에서 받아 저장. 받기 실패면 오래된 캐시라도 씀 */
async function loadPerson(db: SupabaseClient, tmdbId: number): Promise<PersonRow> {
  const { data: cached } = await db
    .from('people')
    .select(PERSON_COLUMNS)
    .eq('tmdb_id', tmdbId)
    .maybeSingle();
  if (cached && !isPersonStale(cached.fetched_at, new Date(), cached.cache_version))
    return cached as PersonRow;
  if (!hasTmdbToken()) {
    if (cached) return cached as PersonRow;
    throw new HttpError(503, 'source_unavailable', '인물 정보를 불러올 수 없어요.');
  }

  const row = await fetchPersonRow(tmdbId);
  if (!row || row === 'not_found') {
    if (cached) return cached as PersonRow;
    throw new HttpError(
      row ? 404 : 502,
      row ? 'not_found' : 'source_failed',
      '인물 정보를 불러오지 못했어요.',
    );
  }
  const { data, error } = await db.from('people').upsert(row).select(PERSON_COLUMNS).single();
  if (error) console.warn('people upsert', error);
  return (data as PersonRow | null) ?? row;
}

function toProfile(r: PersonRow): PersonProfile {
  return {
    tmdbId: r.tmdb_id,
    name: r.name,
    originalName: r.original_name,
    profileUrl: tmdbPoster(r.profile_path, 'w342'),
    birthday: r.birthday,
    deathday: r.deathday,
    placeOfBirth: r.place_of_birth,
    knownFor: r.known_for,
    biography: r.biography,
    sources: infoSources(['TMDB'], {
      biographySource: r.biography_source,
      wikiUrl: r.wiki_url,
      birthplaceSource: r.birthplace_source,
      wikidataId: r.wikidata_id,
    }),
  };
}

/** 작품 목록 한 줄 → 검색 결과 모양 (앱의 바로 기록 · 상세 열기를 그대로 씀) */
function toWork(c: PersonCredit): PersonWork {
  return {
    key: `movie:tmdb:${c.movieId}`,
    type: 'movie',
    source: 'tmdb',
    sourceId: String(c.movieId),
    title: c.title,
    editionLabel: null,
    originalTitle: c.originalTitle,
    creators: [],
    translators: [],
    publisher: null,
    date: c.releaseDate,
    coverUrl: tmdbPoster(c.posterPath, 'w185'),
    isbn13: null,
    groupKey: null,
    recorded: null,
    otherEdition: null,
    matchedPerson: null,
    character: c.character,
  };
}
