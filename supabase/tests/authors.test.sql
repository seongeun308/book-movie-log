-- pgTAP: `npx supabase test db`
-- 책 저자 전거 공유 캐시 (20261217000000_authors.sql · domain/author.ts)
begin;
select plan(9);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into public.authors (kac, label, birth_year, jobs, books) values
  ('KAC999999001', '한강', 1970, '{소설가}',
   '[{"title":"소년이 온다","isbn13":"9788936434120","year":2014,"publisher":"창비","editions":3}]');

-- 권한: 읽기만 (people · works 공유 캐시와 같음), anon 은 없음
select ok(has_table_privilege('authenticated', 'public.authors', 'SELECT'), 'authenticated 읽기');
select ok(not has_table_privilege('authenticated', 'public.authors', 'INSERT, UPDATE, DELETE, TRUNCATE'), 'authenticated 쓰기 없음');
select ok(not has_table_privilege('anon', 'public.authors', 'SELECT, INSERT, UPDATE, DELETE'), 'anon 권한 없음');

select throws_ok(
  $$insert into public.authors (kac, label) values ('KAC1', '이름')$$,
  '23514', null, '전거번호 형식만'
);
select throws_ok(
  $$insert into public.authors (kac, label, books) values ('KAC200000001', '이름', '{}')$$,
  '23514', null, '저서는 배열만'
);

-- 작품 저자 항목에 kac 를 더해도 통계 인물 순위는 이름으로 셈
insert into public.works (id, type, source, source_id, title, creators) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'book', 'kakao', 'authors-test-1', '소년이 온다',
   '[{"role":"author","name":"한강","kac":"KAC999999001"},{"role":"translator","name":"옮긴이","kac":null}]');
insert into public.records (id, user_id, work_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done', '2026-11-01');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select label from public.authors where kac = 'KAC999999001'), '한강', '로그인 사용자는 저자 캐시를 읽음');
select throws_ok(
  $$update public.authors set label = 'x' where kac = 'KAC999999001'$$,
  '42501', null, '사용자는 저자 캐시를 고칠 수 없음'
);
select is(
  (select creators->0->>'kac' from public.sync_pull_works(null)
   where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'KAC999999001',
  '로컬 동기화에 저자 전거번호가 실림'
);
select ok(
  (select (public.stats_overview('2026-01-01', '2026-12-31', 'month')->'people') @> '[{"role":"author","name":"한강","n":1}]'),
  '통계 저자 순위는 kac 가 있어도 그대로'
);

select * from finish();
rollback;
