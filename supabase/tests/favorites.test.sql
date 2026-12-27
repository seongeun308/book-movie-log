-- pgTAP: `npx supabase test db`
-- 찜 (20261227000000_favorites.sql · domain/favorite.ts · domain/sync.ts)
begin;
select plan(33);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title, updated_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', 'f1', '영화', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'book', 'kakao', 'f2', '책', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'movie', 'tmdb', 'f3', '찜 안 한 영화', '2026-01-01T00:00:00Z');
insert into public.works (id, type, source, title, created_by) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'movie', 'manual', 'A 의 영화', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-00000000000b', 'movie', 'manual', 'B 의 영화', '22222222-2222-2222-2222-222222222222');
insert into public.editions (id, work_id, source, source_id, updated_at) values
  ('eeeeeeee-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'kakao', 'fe2', '2026-01-01T00:00:00Z');

-- 1) 권한 · RLS
select ok(has_table_privilege('authenticated', 'public.favorites', 'SELECT'), 'authenticated 읽기');
select ok(has_table_privilege('authenticated', 'public.favorites', 'INSERT'), 'authenticated 추가');
select ok(has_table_privilege('authenticated', 'public.favorites', 'UPDATE'), 'authenticated 수정');
select ok(not has_table_privilege('authenticated', 'public.favorites', 'DELETE'), 'DELETE 없음 (소프트 삭제)');
select ok(not has_table_privilege('anon', 'public.favorites', 'SELECT'), 'anon 읽기 없음');
select ok((select relrowsecurity from pg_class where oid = 'public.favorites'::regclass), 'RLS 켜짐');

insert into public.favorites (id, user_id, work_id) values
  ('ffffffff-0000-0000-0000-0000000000b1', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000003');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.favorites), 0, '남의 찜은 안 보임');
select lives_ok(
  $$insert into public.favorites (id, work_id, favorited_at, updated_at) values
    ('ffffffff-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z')$$,
  '기록 없는 작품 찜'
);
select lives_ok(
  $$insert into public.favorites (id, work_id, edition_id) values
    ('ffffffff-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000002')$$,
  '책은 판본까지'
);
select lives_ok(
  $$insert into public.favorites (work_id) values ('aaaaaaaa-0000-0000-0000-00000000000a')$$,
  '내가 직접 등록한 작품'
);
select throws_ok(
  $$insert into public.favorites (work_id) values ('aaaaaaaa-0000-0000-0000-00000000000b')$$,
  '42501', null, '남이 직접 등록한 작품은 찜할 수 없음'
);
select throws_ok(
  $$insert into public.favorites (user_id, work_id) values
    ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001')$$,
  '42501', null, '남의 이름으로 찜할 수 없음'
);
select throws_ok(
  $$insert into public.favorites (work_id, edition_id) values
    ('aaaaaaaa-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000002')$$,
  '42501', null, '다른 작품의 판본은 안 됨'
);
select throws_ok(
  $$update public.favorites set work_id = 'aaaaaaaa-0000-0000-0000-00000000000b'
    where id = 'ffffffff-0000-0000-0000-000000000001'$$,
  '42501', null, '남의 직접 등록 작품으로 바꿀 수도 없음'
);
-- 앱이 이 제약 이름으로 충돌을 가림 (domain/sync classifyPushError)
select throws_ok(
  $$insert into public.favorites (work_id) values ('aaaaaaaa-0000-0000-0000-000000000001')$$,
  '23505',
  'duplicate key value violates unique constraint "favorites_user_id_work_id_key"',
  '작품당 하나'
);

-- 2) 시각 — 기기 시각 보존 · 미래는 자름 · 되살리면 맨 앞
select is(
  (select favorited_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  '2026-02-01T00:00:00Z'::timestamptz, '기기가 보낸 찜한 시각 보존'
);
select is(
  (select server_updated_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  now(), 'server_updated_at 은 서버 시각'
);
update public.favorites set deleted_at = now() where id = 'ffffffff-0000-0000-0000-000000000001';
select is(
  (select favorited_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  '2026-02-01T00:00:00Z'::timestamptz, '풀 때는 찜한 시각 그대로'
);
update public.favorites set deleted_at = null where id = 'ffffffff-0000-0000-0000-000000000001';
select is(
  (select favorited_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  now(), '되살리면 찜한 시각이 새로 찍힘'
);
update public.favorites set favorited_at = now() + interval '1 day' where id = 'ffffffff-0000-0000-0000-000000000001';
select is(
  (select favorited_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  now(), '미래 시각은 now() 로 자름'
);

-- 3) 기록과 별개
select is((select count(*)::int from public.records), 0, '찜해도 회차가 생기지 않음');
select is((select count(*)::int from public.v_work_summary), 0, '서재 · 리스트(v_work_summary)에 안 나옴');
select is((select count(*)::int from public.v_calendar_entries), 0, '캘린더에 안 나옴');
insert into public.records (id, work_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done', '2026-12-01');
update public.records set status = 'planned', finished_date = null where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.records set deleted_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is(
  (select deleted_at from public.favorites where id = 'ffffffff-0000-0000-0000-000000000001'),
  null, '기록 추가 · 상태 변경 · 삭제에도 찜은 그대로'
);

-- 4) 동기화 — 기록 없이 찜만 한 작품 · 판본도 받음
select ok(
  exists (select 1 from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  '찜만 한 작품 받기'
);
select ok(
  exists (select 1 from public.sync_pull_works('2026-06-01T00:00:00Z') where id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  '작품은 오래됐어도 새로 찜하면 포함'
);
select ok(
  not exists (select 1 from public.sync_pull_works(null) where id = 'aaaaaaaa-0000-0000-0000-000000000003'),
  '남이 찜한 작품은 제외'
);
select set_eq(
  $$select id from public.sync_pull_editions(null)$$,
  $$values ('eeeeeeee-0000-0000-0000-000000000002'::uuid)$$,
  '찜한 작품의 판본 받기'
);
select is((select count(*)::int from public.sync_pull_works(now() + interval '1 minute')), 0, '바뀐 것이 없으면 0');

-- 5) 보존 기간 — 푼 찜은 90일 뒤 영구 삭제, 같은 id 로 되살리지 못함
update public.favorites set deleted_at = now() where id = 'ffffffff-0000-0000-0000-000000000002';
reset role;
select is((public.purge_expired(now() + interval '89 days') ->> 'favorites')::int, 0, '89일: 유지');
select is((public.purge_expired(now() + interval '91 days') ->> 'favorites')::int, 1, '91일: 푼 찜만 영구 삭제');
set local role authenticated;
select throws_ok(
  $$insert into public.favorites (id, work_id) values
    ('ffffffff-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002')$$,
  'P0001', null, '영구 삭제한 id 로는 되살리지 못함'
);
select lives_ok(
  $$insert into public.favorites (work_id) values ('aaaaaaaa-0000-0000-0000-000000000002')$$,
  '새 id 로는 다시 찜할 수 있음'
);

select * from finish();
rollback;
