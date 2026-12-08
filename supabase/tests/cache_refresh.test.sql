-- pgTAP: `npx supabase test db`
-- 외부 API 캐시 주기 갱신 (20261220000000_cache_refresh.sql · domain/cacheRefresh.ts)
begin;
select plan(18);

-- 기준 시각 2026-12-09, TMDB 150일 → 2026-07-12 이전 / 카카오 30일 → 2026-11-09 이전
insert into public.works (id, type, source, source_id, title, fetched_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'movie', 'tmdb', '101', '오래된 영화', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'movie', 'tmdb', '102', '받은 적 없는 영화', null),
  ('aaaaaaaa-0000-0000-0000-0000000000c3', 'movie', 'tmdb', '103', '최근 영화', '2026-11-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c4', 'movie', 'tmdb', '104', '실패 뒤 기다리는 영화', '2026-02-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c5', 'movie', 'tmdb', '105', '다시 시도할 영화', '2026-03-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c6', 'movie', 'kobis', '20183782', 'KOBIS 영화', '2026-01-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c7', 'book', 'kakao', '9788936434120', '오래된 책', '2026-10-01T00:00:00Z'),
  ('aaaaaaaa-0000-0000-0000-0000000000c8', 'book', 'kakao', '9788936434121', '최근 책', '2026-12-01T00:00:00Z');
insert into public.editions (id, work_id, source, source_id, isbn13, fetched_at) values
  ('eeeeeeee-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c7', 'kakao', '9788936434120', '9788936434120', '2026-10-01T00:00:00Z'),
  ('eeeeeeee-0000-0000-0000-0000000000c2', 'aaaaaaaa-0000-0000-0000-0000000000c8', 'nl', '9788936434121', '9788936434121', '2026-10-01T00:00:00Z');
insert into public.people (tmdb_id, name, fetched_at) values
  (90001, '오래된 인물', '2026-01-01T00:00:00Z'),
  (90002, '최근 인물', '2026-12-01T00:00:00Z');
insert into public.cache_refresh (kind, key, attempted_at, failures, next_attempt_at) values
  ('tmdb_work', 'aaaaaaaa-0000-0000-0000-0000000000c4', '2026-12-08T00:00:00Z', 2, '2026-12-10T00:00:00Z'),
  ('tmdb_work', 'aaaaaaaa-0000-0000-0000-0000000000c5', '2026-12-08T00:00:00Z', 1, '2026-12-09T00:00:00Z');

select is(
  array(select key from public.cache_refresh_due('tmdb_work', '2026-07-12T00:00:00Z', '2026-12-09T00:00:00Z', 10)),
  array['aaaaaaaa-0000-0000-0000-0000000000c2', 'aaaaaaaa-0000-0000-0000-0000000000c1', 'aaaaaaaa-0000-0000-0000-0000000000c5'],
  'TMDB 영화: 받은 적 없음 → 오래된 순, 최근 · KOBIS · 기다리는 중 제외, 다시 시도할 때가 된 것 포함'
);
select is(
  (select failures from public.cache_refresh_due('tmdb_work', '2026-07-12T00:00:00Z', '2026-12-09T00:00:00Z', 10)
   where key = 'aaaaaaaa-0000-0000-0000-0000000000c5'),
  1,
  '이전 실패 횟수를 같이 줌'
);
select is(
  (select count(*)::int from public.cache_refresh_due('tmdb_work', '2026-07-12T00:00:00Z', '2026-12-09T00:00:00Z', 1)),
  1,
  '한 번에 p_limit 개까지'
);
select is(
  array(select key from public.cache_refresh_due('kakao_book', '2026-11-09T00:00:00Z', '2026-12-09T00:00:00Z', 10)),
  array['aaaaaaaa-0000-0000-0000-0000000000c7'],
  '카카오 책: 30일 넘은 것만'
);
select is(
  array(select key from public.cache_refresh_due('kakao_edition', '2026-11-09T00:00:00Z', '2026-12-09T00:00:00Z', 10)),
  array['eeeeeeee-0000-0000-0000-0000000000c1'],
  '판본: 카카오 값뿐인 것만 (국중도 판본 제외)'
);
select is(
  array(select key from public.cache_refresh_due('tmdb_person', '2026-07-12T00:00:00Z', '2026-12-09T00:00:00Z', 10)),
  array['90001'],
  '인물: 오래된 것만'
);
select is(
  (select count(*)::int from public.cache_refresh_due('unknown', '2026-07-12T00:00:00Z', '2026-12-09T00:00:00Z', 10)),
  0,
  '모르는 종류는 없음'
);
select throws_ok(
  $$insert into public.cache_refresh (kind, key, attempted_at, next_attempt_at) values ('aladin', 'x', now(), now())$$,
  '23514', null, '종류는 정해진 넷만'
);
select throws_ok(
  $$insert into public.cache_refresh (kind, key, attempted_at, failures, next_attempt_at) values ('tmdb_work', 'x', now(), -1, now())$$,
  '23514', null, '실패 횟수는 음수 불가'
);

select ok(
  (select purged_at is null from public.cache_refresh where key = 'aaaaaaaa-0000-0000-0000-0000000000c4'),
  '비운 시각은 처음엔 비어 있음'
);
-- 비우기 단계가 쓰는 갱신: TMDB 값만 비워도 제목 등은 그대로 · 제약 통과
update public.works set overview = null, cast_members = '[]', cover_url = null, palette = null, genres = '{}'
  where id = 'aaaaaaaa-0000-0000-0000-0000000000c1';
select is(
  (select title || '|' || coalesce(cover_url, '-') || '|' || jsonb_array_length(cast_members) from public.works
   where id = 'aaaaaaaa-0000-0000-0000-0000000000c1'),
  '오래된 영화|-|0',
  '사라진 영화 비우기: 제목은 남고 포스터 · 출연진은 빔'
);

-- 확장 · cron
select ok(
  (select count(*) = 2 from pg_extension where extname in ('pg_cron', 'pg_net')),
  'pg_cron · pg_net 설치'
);
select is(
  (select schedule || ' ' || command from cron.job where jobname = 'refresh-works'),
  '30 18 * * * select public.invoke_refresh_works()',
  '하루 1번 03:30 KST'
);
select is(public.invoke_refresh_works(), null::bigint, 'Vault 값이 없으면 부르지 않고 건너뜀');

-- 권한: 앱 사용자는 기록 · 고르기 · cron 호출 모두 못 함
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$select * from public.cache_refresh$$, '42501', null, '로그인 사용자: 기록 읽기 불가');
select throws_ok(
  $$select * from public.cache_refresh_due('tmdb_work', now(), now(), 10)$$,
  '42501', null, '로그인 사용자: 고르기 함수 실행 불가'
);
select throws_ok($$select public.invoke_refresh_works()$$, '42501', null, '로그인 사용자: cron 호출 함수 실행 불가');
reset role;

set local role anon;
select throws_ok($$select * from public.cache_refresh$$, '42501', null, '비로그인: 기록 읽기 불가');
reset role;

select * from finish();
rollback;
