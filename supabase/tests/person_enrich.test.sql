-- pgTAP: `npx supabase test db`
-- 인물 데이터 보강 (20261218000000_person_enrich.sql · domain/person · domain/movieMatch · domain/workInfo)
begin;
select plan(11);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');

-- 기존 캐시 행은 버전 1 → 함수(PERSON_CACHE_VERSION 2)가 한 번 다시 받음
insert into public.people (tmdb_id, name) values (999999911, '봉준호');
insert into public.authors (kac, label) values ('KAC999999011', '한강');
select is((select cache_version from public.people where tmdb_id = 999999911), 1::smallint, '기존 인물 캐시는 버전 1');
select is((select cache_version from public.authors where kac = 'KAC999999011'), 1::smallint, '기존 저자 캐시는 버전 1');

-- 출처 값 · 위키백과 주소 · 위키데이터 id 형식
select lives_ok(
  $$update public.people set biography = '봉준호는 영화 감독이다.', biography_source = 'wikipedia',
      place_of_birth = '대구광역시', birthplace_source = 'wikidata',
      wiki_url = 'https://ko.wikipedia.org/wiki/%EB%B4%89%EC%A4%80%ED%98%B8', wikidata_id = 'Q495980',
      cache_version = 2
    where tmdb_id = 999999911$$,
  '위키백과 약력 · 위키데이터 출생지 저장'
);
select throws_ok(
  $$update public.people set biography_source = 'naver' where tmdb_id = 999999911$$,
  '23514', null, '약력 출처는 tmdb · wikipedia 만'
);
select throws_ok(
  $$update public.people set wiki_url = 'https://evil.example/wiki/x' where tmdb_id = 999999911$$,
  '23514', null, '위키백과 주소는 한국어 위키백과만'
);
select throws_ok(
  $$update public.authors set wikidata_id = 'X1' where kac = 'KAC999999011'$$,
  '23514', null, '위키데이터 id 형식'
);
select throws_ok(
  $$update public.authors set biography_source = 'tmdb' where kac = 'KAC999999011'$$,
  '23514', null, '저자 약력 출처는 위키백과만'
);

-- 작품: 맞춰 본 시각 · 저자 재조회 기록은 로컬 동기화에 실리고 통계는 그대로
insert into public.works (id, type, source, source_id, title, creators, cross_checked_at) values
  ('aaaaaaaa-0000-0000-0000-000000000011', 'movie', 'kobis', 'enrich-test-1', '기생충',
   '[{"role":"director","name":"봉준호","tmdbId":21684}]', '2026-12-08T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-000000000012', 'book', 'kakao', 'enrich-test-2', '신간',
   '[{"role":"author","name":"신인","kac":null,"kacCheckedAt":"2026-12-01T00:00:00Z","kacMisses":2}]', null);
insert into public.records (id, user_id, work_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000011', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000011', 1, 'done', '2026-11-01'),
  ('bbbbbbbb-0000-0000-0000-000000000012', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000012', 1, 'done', '2026-11-02');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is(
  (select biography_source || ' ' || wiki_url from public.people where tmdb_id = 999999911),
  'wikipedia https://ko.wikipedia.org/wiki/%EB%B4%89%EC%A4%80%ED%98%B8',
  '로그인 사용자는 약력 출처를 읽음'
);
select is(
  (select cross_checked_at from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000011'),
  '2026-12-08T00:00:00Z'::timestamptz,
  '로컬 동기화에 맞춰 본 시각이 실림'
);
select is(
  (select creators->0->>'kacMisses' from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000012'),
  '2',
  '로컬 동기화에 전거 재조회 기록이 실림'
);
select ok(
  (select (public.stats_overview('2026-01-01', '2026-12-31', 'month')->'people') @> '[{"role":"author","name":"신인","n":1}]'),
  '통계 인물 순위는 재조회 기록이 있어도 그대로'
);

select * from finish();
rollback;
