-- pgTAP: `npx supabase test db`
-- 오프라인 동기화 (20261214000000_offline_sync.sql · domain/sync.ts)
begin;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title, updated_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', 's1', '내 영화', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', 's2', '남의 영화', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'book', 'kakao', 's3', '내 책', '2026-01-01T00:00:00Z');
insert into public.editions (id, work_id, source, source_id, updated_at) values
  ('eeeeeeee-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'kakao', 'e3', '2026-01-01T00:00:00Z');

-- B 의 기록 (A 에게 보이면 안 됨)
insert into public.records (id, user_id, work_id, round, status)
values ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
        'aaaaaaaa-0000-0000-0000-000000000002', 1, 'done');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

-- 1) 앱이 보낸 과거 수정 시각은 그대로, 미래 시각은 now() 로 자름
insert into public.records (id, work_id, round, status, updated_at)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done',
        '2026-02-01T09:00:00Z');
select is(
  (select updated_at from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '2026-02-01T09:00:00Z'::timestamptz,
  'insert: 기기 수정 시각 보존'
);
select is(
  (select server_updated_at from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  now(),
  'insert: server_updated_at 은 서버 시각'
);

update public.records set rating = 4.5, updated_at = '2026-02-02T09:00:00Z'
where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select updated_at from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '2026-02-02T09:00:00Z'::timestamptz,
  'update: 기기 수정 시각 보존'
);

update public.records set rating = 4.0, updated_at = now() + interval '1 day'
where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select updated_at from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  now(),
  'update: 미래 시각은 now() 로 자름'
);

-- 2) updated_at 을 보내지 않는 쓰기(웹 직결)는 now()
update public.records set updated_at = '2026-02-03T00:00:00Z' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.records set rating = 3.5 where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select updated_at from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  now(),
  'updated_at 없이 고치면 now()'
);

-- 3) LWW: 서버가 더 최근이면 오래된 수정은 0행
update public.records set updated_at = '2026-03-01T00:00:00Z' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.records set rating = 1.0, updated_at = '2026-02-15T00:00:00Z'
where id = 'bbbbbbbb-0000-0000-0000-000000000001' and updated_at <= '2026-02-15T00:00:00Z';
select is(
  (select rating from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  3.5,
  '서버가 더 최근이면 오래된 수정은 반영 안 됨'
);
update public.records set rating = 2.0, updated_at = '2026-03-02T00:00:00Z'
where id = 'bbbbbbbb-0000-0000-0000-000000000001' and updated_at <= '2026-03-02T00:00:00Z';
select is(
  (select rating from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  2.0,
  '더 최근 수정은 반영'
);

-- 4) 리뷰 숨김(서버 계산)만 바뀌면 리뷰 updated_at 유지
insert into public.reviews (id, record_id, one_liner, updated_at)
values ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '좋았다',
        '2026-02-05T00:00:00Z');
update public.records set status = 'in_progress' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select hidden from public.reviews where id = 'cccccccc-0000-0000-0000-000000000001'),
  true,
  '완료에서 벗어나면 리뷰 숨김 (기존 트리거)'
);
select is(
  (select updated_at from public.reviews where id = 'cccccccc-0000-0000-0000-000000000001'),
  '2026-02-05T00:00:00Z'::timestamptz,
  '숨김만 바뀌면 리뷰 수정 시각 유지'
);

-- 5) 공유 캐시 증분: 내 기록이 가리키는 작품·판본만
insert into public.records (id, work_id, edition_id, round, status)
values ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003',
        'eeeeeeee-0000-0000-0000-000000000003', 1, 'planned');
select set_eq(
  $$select id from public.sync_pull_works(null)$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid), ('aaaaaaaa-0000-0000-0000-000000000003'::uuid)$$,
  '처음 받기: 내 작품만 (남의 기록 작품 제외)'
);
select is(
  (select count(*)::int from public.sync_pull_works(now() + interval '1 minute')),
  0,
  '커서 뒤로 바뀐 것이 없으면 0'
);
select set_eq(
  $$select id from public.sync_pull_works('2026-06-01T00:00:00Z')$$,
  $$values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid), ('aaaaaaaa-0000-0000-0000-000000000003'::uuid)$$,
  '작품은 오래됐어도 내 기록이 새로 생기면 포함'
);
select set_eq(
  $$select id from public.sync_pull_editions(null)$$,
  $$values ('eeeeeeee-0000-0000-0000-000000000003'::uuid)$$,
  '판본: 내 작품의 판본'
);

-- 6) 트리거 함수 search_path 고정
select ok(
  (select 'search_path=""' = any(p.proconfig) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'set_sync_times'),
  'set_sync_times search_path 고정'
);

select * from finish();
rollback;
