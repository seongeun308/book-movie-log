-- pgTAP: `npx supabase test db`
-- 작품 소개 · 출연진 (20261215000000_work_info.sql · domain/workInfo.ts)
begin;
select plan(5);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into public.works (id, type, source, source_id, title, overview, cast_members, info_fetched_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', 'w1', '영화', '소개',
   '[{"name":"송강호","character":"기택"}]', '2026-12-01T00:00:00Z');
insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'book', 'kakao', 'w2', '이전에 저장된 책');
insert into public.records (id, user_id, work_id, round, status) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done');

select is(
  (select cast_members from public.works where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  '[]'::jsonb,
  '기존 작품: 출연진은 빈 배열'
);
select is(
  (select info_fetched_at from public.works where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  null,
  '기존 작품: 아직 받아 보지 않음(null) → 상세에서 채움'
);
select throws_ok(
  $$update public.works set cast_members = '{"name":"x"}' where id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '23514',
  null,
  '출연진은 배열만'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is(
  (select overview from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '소개',
  '로컬 동기화(sync_pull_works)에 소개가 실림'
);
select is(
  (select cast_members->0->>'character' from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  '기택',
  '로컬 동기화에 출연진이 실림'
);

select * from finish();
rollback;
