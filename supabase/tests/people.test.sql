-- pgTAP: `npx supabase test db`
-- 영화 인물 공유 캐시 (20261216000000_people.sql · domain/person.ts)
begin;
select plan(9);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into public.people (tmdb_id, name, original_name, known_for, directing) values
  (999999901, '봉준호', 'Bong Joon-ho', 'Directing',
   '[{"movieId":496243,"title":"기생충","originalTitle":null,"releaseDate":"2019-05-30","posterPath":null,"character":null}]');

-- 권한: 읽기만 (works 공유 캐시와 같음), anon 은 없음
select ok(has_table_privilege('authenticated', 'public.people', 'SELECT'), 'authenticated 읽기');
select ok(not has_table_privilege('authenticated', 'public.people', 'INSERT, UPDATE, DELETE, TRUNCATE'), 'authenticated 쓰기 없음');
select ok(not has_table_privilege('anon', 'public.people', 'SELECT, INSERT, UPDATE, DELETE'), 'anon 권한 없음');

select throws_ok(
  $$insert into public.people (tmdb_id, name, acting) values (2, '이름', '{}')$$,
  '23514', null, '작품 목록은 배열만'
);
select throws_ok(
  $$insert into public.people (tmdb_id, name) values (3, ' ')$$,
  '23514', null, '이름은 비울 수 없음'
);

-- 작품 감독·출연 항목에 tmdbId 를 더해도 통계 인물 순위는 이름으로 셈
insert into public.works (id, type, source, source_id, title, creators, cast_members) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', 'people-test-1', '기생충',
   '[{"role":"director","name":"봉준호","tmdbId":999999901}]',
   '[{"name":"송강호","character":"기택","tmdbId":20738}]');
insert into public.records (id, user_id, work_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done', '2026-11-01');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is(
  (select name from public.people where tmdb_id = 999999901),
  '봉준호',
  '로그인 사용자는 인물 캐시를 읽음'
);
select throws_ok(
  $$update public.people set name = 'x' where tmdb_id = 999999901$$,
  '42501', null, '사용자는 인물 캐시를 고칠 수 없음'
);
select is(
  (select cast_members->0->>'tmdbId' from public.sync_pull_works(null)
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '20738',
  '로컬 동기화에 출연 인물 id 가 실림'
);
select ok(
  (select (public.stats_overview('2026-01-01', '2026-12-31', 'month')->'people') @> '[{"role":"director","name":"봉준호","n":1}]'),
  '통계 인물 순위는 tmdbId 가 있어도 그대로'
);

select * from finish();
rollback;
