-- pgTAP: `npx supabase test db`
-- 문장 카드 — 작성 회차 확인, 위치 정보 모양 / 리뷰 내용 필수
begin;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000003', 'movie', 'tmdb', '1', '영화 A'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'movie', 'tmdb', '2', '영화 B');

insert into public.records (id, user_id, work_id, round, status) values
  ('bbbbbbbb-0000-0000-0000-000000000011', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 1, 'done'),
  ('bbbbbbbb-0000-0000-0000-000000000012', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000003', 1, 'done');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.quote_cards (work_id, record_id, text, timecode, style)
    values ('aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000011', '대사', '1:23:45', '{"theme":"night"}')$$,
  '본인 회차에 문장 카드 저장'
);

select throws_ok(
  $$insert into public.quote_cards (work_id, record_id, text)
    values ('aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000012', '남의 회차')$$,
  '23503', null, '다른 사람 회차에는 못 붙임'
);

select throws_ok(
  $$insert into public.quote_cards (work_id, record_id, text)
    values ('aaaaaaaa-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000011', '다른 작품')$$,
  '23503', null, '다른 작품 회차에는 못 붙임'
);

select throws_ok(
  $$insert into public.quote_cards (work_id, text, timecode)
    values ('aaaaaaaa-0000-0000-0000-000000000003', '대사', '1:99')$$,
  '23514', null, '장면 시간 모양 검사'
);

select throws_ok(
  $$insert into public.quote_cards (work_id, text, page)
    values ('aaaaaaaa-0000-0000-0000-000000000003', '문장', 0)$$,
  '23514', null, '페이지는 1 이상'
);

select throws_ok(
  $$insert into public.reviews (record_id, one_liner, body)
    values ('bbbbbbbb-0000-0000-0000-000000000011', '  ', null)$$,
  '23514', null, '리뷰는 한 줄 기록이나 감상평이 있어야 함'
);

select lives_ok(
  $$insert into public.reviews (record_id, body)
    values ('bbbbbbbb-0000-0000-0000-000000000011', '**좋았다**')$$,
  '감상평만 있는 리뷰'
);

select * from finish();
rollback;
