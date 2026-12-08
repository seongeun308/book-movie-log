-- pgTAP: `npx supabase test db`
-- 책 목차 · 영화 원작 책 (20261219000000_work_extras.sql · domain/workExtras.ts)
begin;
select plan(7);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'a@test.local');
insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'book', 'kakao', 'x-extras-1', '이전에 저장된 책');
insert into public.works (id, type, source, source_id, title, based_on, extras_fetched_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'movie', 'tmdb', 'x-extras-2', '원작 있는 영화',
   '[{"isbn13":"9788937473135","title":"82년생 김지영","authors":["조남주"]}]', '2026-12-01T00:00:00Z');
insert into public.records (id, user_id, work_id, round, status) values
  ('bbbbbbbb-0000-0000-0000-0000000000e1', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-0000000000e2', 1, 'done');

select is(
  (select based_on from public.works where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'),
  '[]'::jsonb,
  '기존 작품: 원작 책은 빈 배열'
);
select ok(
  (select toc is null and extras_fetched_at is null from public.works where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'),
  '기존 작품: 목차 없음 · 아직 받아 보지 않음(null) → 상세에서 채움'
);
select throws_ok(
  $$update public.works set based_on = '{"isbn13":"x"}' where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'$$,
  '23514', null, '원작 책은 배열만'
);
select throws_ok(
  $$update public.works set based_on = '[{},{},{},{}]' where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'$$,
  '23514', null, '원작 책은 3권까지'
);
select throws_ok(
  $$update public.works set toc = repeat('가', 20001) where id = 'aaaaaaaa-0000-0000-0000-0000000000e1'$$,
  '23514', null, '목차 길이 상한'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is(
  (select based_on->0->>'title' from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-0000000000e2'),
  '82년생 김지영',
  '로컬 동기화(sync_pull_works)에 원작 책이 실림'
);
select results_eq(
  $$with u as (update public.works set toc = 'a' || chr(10) || 'b'
     where id = 'aaaaaaaa-0000-0000-0000-0000000000e2' returning 1) select count(*)::int from u$$,
  $$values (0)$$,
  '앱 사용자는 공유 캐시(목차)를 고칠 수 없음'
);

select * from finish();
rollback;
