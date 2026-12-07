-- pgTAP: `npx supabase test db`
-- 관람 방식 · 태그 제약 (domain/medium.ts · domain/tags.ts 와 같은 규칙)
begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local');

insert into public.works (id, type, source, source_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000003', 'movie', 'tmdb', '496243', '기생충');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.records (id, work_id, round, status)
values ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 1, 'done');

select lives_ok(
  $$update public.records set medium = 'theater' where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '방식 저장 (극장)'
);
select lives_ok(
  $$update public.records set medium = null where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '방식 지우기 (null)'
);
select throws_ok(
  $$update public.records set medium = 'vhs' where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '정해진 방식만'
);

select lives_ok(
  $$update public.records set tags = array['인생영화', '2026 영화제'] where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '태그 저장'
);
select is(
  (select tags from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000003'),
  array['인생영화', '2026 영화제'],
  '태그 순서 그대로'
);
select lives_ok(
  $$update public.records set tags = '{}' where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '태그 모두 지우기'
);
select throws_ok(
  $$update public.records set tags = array['', 'a'] where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '빈 태그 안 됨'
);
select throws_ok(
  $$update public.records set tags = array[repeat('가', 21)] where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '태그는 20자까지'
);
select throws_ok(
  $$update public.records set tags = array['#태그'] where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '# 는 떼고 저장'
);
select throws_ok(
  $$update public.records set tags = array['SF', 'sf'] where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '같은 태그 중복 안 됨'
);
select throws_ok(
  $$update public.records set tags = array['1','2','3','4','5','6','7','8','9','10','11']
    where id = 'bbbbbbbb-0000-0000-0000-000000000003'$$,
  '23514', null, '태그는 10개까지'
);

select * from finish();
rollback;
