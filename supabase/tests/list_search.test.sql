-- pgTAP: `npx supabase test db`
-- M5 내 기록 텍스트 검색(search_my_records) — 제목·리뷰·문장, 본인 것만, 숨김·삭제 제외
begin;
select plan(15);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title, original_title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'book', 'kakao', '9788936434120', '소년이 온다', null),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', '496243', '기생충', 'Parasite'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'movie', 'tmdb', '1', '100% 오렌지', null),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'movie', 'tmdb', '2', '지운 회차 영화', null);

insert into public.records (id, user_id, work_id, round, status, deleted_at) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done', null),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 1, 'done', null),
  ('bbbbbbbb-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 1, 'done', null),
  ('bbbbbbbb-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', 1, 'done', now()),
  ('bbbbbbbb-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000002', 1, 'done', null);

insert into public.reviews (user_id, record_id, one_liner, body, hidden) values
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001', '광주의 봄', '**아프고** 아름다운 책', false),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000002', '계단', '반지하 냄새', false),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000005', '남의 리뷰 복숭아', null, false);
-- 리뷰 insert 트리거가 hidden 을 false 로 두므로 숨김은 따로
update public.reviews set hidden = true where one_liner = '계단';

insert into public.quote_cards (user_id, work_id, record_id, text) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', '너는 계획이 다 있구나'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000004', '지운 회차의 계획');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select results_eq(
  $$select work_id, matched from public.search_my_records('소년')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, array['title'])$$,
  '제목에서 찾음'
);

select results_eq(
  $$select work_id from public.search_my_records('PARASITE')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000002'::uuid)$$,
  '원제 · 대소문자 무시'
);

select results_eq(
  $$select matched from public.search_my_records('봄')$$,
  $$values (array['review'])$$,
  '한 글자 검색도 리뷰 한 줄 기록에서'
);

select results_eq(
  $$select work_id from public.search_my_records('아프고아름')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid)$$,
  '공백을 무시하고 감상평에서'
);

select is_empty(
  $$select 1 from public.search_my_records('반지하')$$,
  '숨긴 리뷰는 검색 안 됨'
);

select results_eq(
  $$select matched from public.search_my_records('계획이 다')$$,
  $$values (array['quote'])$$,
  '문장 카드에서 찾음'
);

select is_empty(
  $$select 1 from public.search_my_records('지운')$$,
  '지운 회차의 작품·카드는 제외'
);

select is_empty(
  $$select 1 from public.search_my_records('복숭아')$$,
  '다른 사람 리뷰는 안 보임'
);

select results_eq(
  $$select work_id from public.search_my_records('100%')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000003'::uuid)$$,
  '% 는 글자 그대로'
);

select is_empty(
  $$select 1 from public.search_my_records('_')$$,
  '_ 도 글자 그대로'
);

select is_empty($$select 1 from public.search_my_records('   ')$$, '빈 검색어는 결과 없음');

-- v_work_summary 리뷰·문장 수 (묶음 집계로 바꾼 뒤에도 같은 규칙)
select results_eq(
  $$select work_id, review_count, quote_count from public.v_work_summary order by work_id$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, 1, 0),
           ('aaaaaaaa-0000-0000-0000-000000000002'::uuid, 0, 1),
           ('aaaaaaaa-0000-0000-0000-000000000003'::uuid, 0, 0)$$,
  '요약 뷰: 숨긴 리뷰 제외, 지운 회차 작품 제외, 본인 것만'
);

select is(
  (select round_count from public.v_work_summary where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  1,
  '요약 뷰: 다른 사람 회차는 세지 않음'
);

reset role;

select ok(
  (select count(*) = 5 from pg_indexes where schemaname = 'public' and indexname like '%_trgm_idx'),
  'pg_trgm 인덱스 5개'
);

select ok(
  not has_function_privilege('anon', 'public.search_my_records(text)', 'execute'),
  '로그인 전에는 검색 함수를 못 부름'
);

select * from finish();
rollback;
