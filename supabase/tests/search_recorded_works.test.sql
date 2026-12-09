-- pgTAP: `npx supabase test db`
-- 검색 결과의 "내 기록" 한 번에 (search_recorded_works) — _shared/records.ts attachRecords
begin;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title, normalized_key, created_by) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', '101', '영화', null, null),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'kobis', 'K1', '코비스 영화', null, null),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'book', 'kakao', '9780000000001', '책', '책|저자', null),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'book', 'kakao', '9780000000009', '남의 책', '남|저자', null),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'book', 'manual', null, '직접 등록 책', '책|저자', '11111111-1111-1111-1111-111111111111');

insert into public.editions (id, work_id, source, source_id, isbn13) values
  ('eeeeeeee-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'kakao', '9780000000001', '9780000000001'),
  ('eeeeeeee-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000004', 'kakao', '9780000000009', '9780000000009');

insert into public.records (user_id, work_id, edition_id, round, status, deleted_at) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 1, 'done', null),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 2, 'in_progress', null),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000003', 1, 'planned', null),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000005', null, 1, 'done', null),
  -- 지운 기록은 없는 것으로
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', null, 1, 'done', now()),
  -- 다른 사용자 기록
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000004', 'eeeeeeee-0000-0000-0000-000000000004', 1, 'done', null);

-- 권한: authenticated 만 실행
select ok(has_function_privilege('authenticated', 'public.search_recorded_works(text[], text[], text[], text[])', 'execute'), 'authenticated 실행 가능');
select ok(not has_function_privilege('anon', 'public.search_recorded_works(text[], text[], text[], text[])', 'execute'), 'anon 실행 불가');
select ok((select 'search_path=""' = any(p.proconfig) and not p.prosecdef from pg_proc p
           where p.proname = 'search_recorded_works'), 'security invoker · search_path 고정');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

create temp table r as
  select * from public.search_recorded_works(
    array['9780000000001', '9780000000009'], array['책|저자'], array['101', '999'], array['K1']);

select is((select status || ':' || latest_round from r where match_kind = 'tmdb' and match_key = '101'),
  'in_progress:2', 'TMDB 영화 — 최신 회차 요약');
select is((select edition_id from r where match_kind = 'isbn' and match_key = '9780000000001'),
  'eeeeeeee-0000-0000-0000-000000000003'::uuid, 'ISBN 판본 — 기록한 판본');
select is((select count(*)::int from r where match_kind = 'group'), 1, '묶기 키 — 직접 등록 작품은 빼고 하나');
select is((select work_id from r where match_kind = 'group'),
  'aaaaaaaa-0000-0000-0000-000000000003'::uuid, '묶기 키로 같은 작품');
select is((select count(*)::int from r where match_kind = 'kobis'), 0, '지운 기록은 없음');
select is((select count(*)::int from r where match_key = '9780000000009'), 0, '남의 기록은 안 보임');

-- 빈 배열 · null 도 오류 없이 빈 결과
select is((select count(*)::int from public.search_recorded_works('{}', '{}', null, null)), 0, '빈 입력은 빈 결과');

select * from finish();
rollback;
