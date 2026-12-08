// 28 · W21 영화 인물 상세 — TMDB 인물(머리 · 약력 · 연출작 · 출연작)을 공유 캐시(people)에서 주고,
// 없거나 7일이 지났으면 TMDB 에서 다시 받아 저장. 작품 목록에는 호출한 사용자의 기록(상태 배지)을 붙임.
// 호출: 캐시가 오래됐을 때만 TMDB 2번(ko-KR 상세+작품 목록, en-US 상세) — 병렬.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { adminClient } from '../_shared/clients.ts';
import {
  isPersonStale,
  parsePersonCredits,
  pickActing,
  pickDirecting,
  type PersonCredit,
  type PersonProfile,
  type PersonResponse,
  type PersonWork,
} from '../_shared/domain/person.ts';
import { isPersonId, pickOverview } from '../_shared/domain/workInfo.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { attachRecords } from '../_shared/records.ts';
import { hasTmdbToken, tmdbPoster } from '../_shared/sources/tmdb.ts';
import { getTmdbPerson } from '../_shared/sources/tmdbPeople.ts';

type Body = { tmdbId?: unknown };

type PersonRow = {
  tmdb_id: number;
  name: string;
  original_name: string | null;
  profile_path: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for: string | null;
  biography: string | null;
  directing: unknown;
  acting: unknown;
  fetched_at: string;
};

const COLUMNS =
  'tmdb_id, name, original_name, profile_path, birthday, deathday, place_of_birth, known_for, biography, directing, acting, fetched_at';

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
    .select(COLUMNS)
    .eq('tmdb_id', tmdbId)
    .maybeSingle();
  if (cached && !isPersonStale(cached.fetched_at, new Date())) return cached as PersonRow;
  if (!hasTmdbToken()) {
    if (cached) return cached as PersonRow;
    throw new HttpError(503, 'source_unavailable', '인물 정보를 불러올 수 없어요.');
  }

  const [ko, en] = await Promise.all([
    getTmdbPerson(tmdbId, 'ko-KR').catch((e) => (console.warn('tmdb person', e), null)),
    getTmdbPerson(tmdbId, 'en-US').catch((e) => (console.warn('tmdb person en', e), null)),
  ]);
  if (!ko || ko.adult) {
    if (cached) return cached as PersonRow;
    throw new HttpError(
      ko ? 404 : 502,
      ko ? 'not_found' : 'source_failed',
      '인물 정보를 불러오지 못했어요.',
    );
  }

  const name = ko.name.trim() || en?.name.trim() || '';
  const enName = en?.name.trim() || null;
  const row = {
    tmdb_id: tmdbId,
    name,
    original_name: enName && enName !== name ? enName : null,
    profile_path: ko.profile_path || null,
    birthday: ko.birthday || null,
    deathday: ko.deathday || null,
    place_of_birth: ko.place_of_birth?.trim() || null,
    known_for: ko.known_for_department || null,
    biography: pickOverview(ko.biography, en?.biography),
    directing: pickDirecting(ko.movie_credits?.crew ?? []),
    acting: pickActing(ko.movie_credits?.cast ?? []),
    fetched_at: new Date().toISOString(),
  };
  const { data, error } = await db.from('people').upsert(row).select(COLUMNS).single();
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
