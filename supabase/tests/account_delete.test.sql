-- pgTAP: `npx supabase test db`
-- 계정 삭제(delete-account Edge Function) — auth.users 를 지우면 그 사용자 데이터가 모두 지워지고
-- 다른 사용자 데이터·공유 캐시 작품은 그대로
begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

-- 공유 캐시 작품 1 + A 가 직접 등록한 작품(판본 포함) 1
insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', '1', '공유 영화');
insert into public.works (id, type, source, title, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'book', 'manual', 'A의 책', '11111111-1111-1111-1111-111111111111');
insert into public.editions (id, work_id, source, created_by) values
  ('eeeeeeee-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'manual', '11111111-1111-1111-1111-111111111111');

insert into public.records (id, user_id, work_id, edition_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000011', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 1, 'done', '2026-12-01'),
  ('bbbbbbbb-0000-0000-0000-000000000012', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000002', 1, 'done', '2026-12-02'),
  ('bbbbbbbb-0000-0000-0000-000000000021', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001', null, 1, 'done', '2026-12-03');

insert into public.reviews (user_id, record_id, one_liner) values
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000011', 'A 리뷰'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000021', 'B 리뷰');

insert into public.quote_cards (user_id, work_id, record_id, text) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000012', 'A 문장');

insert into public.user_cover_overrides (user_id, work_id, tmdb_poster_path) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '/a.jpg');

insert into public.goals (user_id, year, type, target) values
  ('11111111-1111-1111-1111-111111111111', 2026, 'book', 12);

insert into public.favorites (user_id, work_id, edition_id) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000002');

select lives_ok(
  $$delete from auth.users where id = '11111111-1111-1111-1111-111111111111'$$,
  '직접 등록 작품을 회차·문장이 가리켜도 사용자 삭제가 막히지 않음'
);

select is((select count(*)::int from public.profiles where user_id = '11111111-1111-1111-1111-111111111111'), 0, '프로필 삭제');
select is((select count(*)::int from public.records where user_id = '11111111-1111-1111-1111-111111111111'), 0, '회차 삭제');
select is((select count(*)::int from public.reviews where user_id = '11111111-1111-1111-1111-111111111111'), 0, '리뷰 삭제');
select is((select count(*)::int from public.quote_cards where user_id = '11111111-1111-1111-1111-111111111111'), 0, '문장 카드 삭제');
select is((select count(*)::int from public.user_cover_overrides where user_id = '11111111-1111-1111-1111-111111111111'), 0, '표지 오버라이드 삭제');
select is((select count(*)::int from public.goals where user_id = '11111111-1111-1111-1111-111111111111'), 0, '목표 삭제');
select is((select count(*)::int from public.favorites where user_id = '11111111-1111-1111-1111-111111111111'), 0, '찜 삭제');
select is(
  (select count(*)::int from public.works where created_by = '11111111-1111-1111-1111-111111111111')
  + (select count(*)::int from public.editions where created_by = '11111111-1111-1111-1111-111111111111'),
  0, '직접 등록 작품·판본 삭제'
);
select is((select count(*)::int from public.works where id = 'aaaaaaaa-0000-0000-0000-000000000001'), 1, '공유 캐시 작품은 남음');
select is(
  (select count(*)::int from public.records where user_id = '22222222-2222-2222-2222-222222222222')
  + (select count(*)::int from public.reviews where user_id = '22222222-2222-2222-2222-222222222222'),
  2, '다른 사용자 데이터는 그대로'
);

select * from finish();
rollback;
