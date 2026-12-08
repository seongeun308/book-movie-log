-- pgTAP: `npx supabase test db`
-- 보존 기간 정리 (20261221000000_retention.sql · domain/retention.ts)
begin;
select plan(22);

-- 1) 기간 값 — domain RETENTION_DAYS 와 같음
select is(public.retention_days('soft_delete'), 90, '소프트 삭제 90일');
select is(public.retention_days('purge_log'), 365, '영구 삭제 기록 365일');
select is(public.retention_days('auth_audit_log'), 90, '로그인 감사 기록 90일');
select is(public.retention_days('ocr_usage_daily'), 2, '하루 글자 인식 횟수 2일');

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', 'r1', '영화 1'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', 'r2', '영화 2');

-- A: 지운 회차(리뷰 · 문장 카드 달림) · 살아 있는 회차 · 지운 리뷰 · 지운 목표 · 살아 있는 목표
insert into public.records (id, user_id, work_id, round, status, finished_date) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 1, 'done', '2026-01-01'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000002', 1, 'done', '2026-01-02');
insert into public.reviews (id, user_id, record_id, one_liner) values
  ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'bbbbbbbb-0000-0000-0000-000000000001', '지운 회차의 리뷰'),
  ('cccccccc-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'bbbbbbbb-0000-0000-0000-000000000002', '지운 리뷰'),
  ('cccccccc-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111',
   'bbbbbbbb-0000-0000-0000-000000000002', '살아 있는 리뷰');
insert into public.quote_cards (id, user_id, work_id, record_id, text) values
  ('dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '남는 문장');
insert into public.goals (id, user_id, year, type, target) values
  ('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 2025, 'all', 10),
  ('eeeeeeee-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 2026, 'all', 10);

update public.records set deleted_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.reviews set deleted_at = now() where id = 'cccccccc-0000-0000-0000-000000000002';
update public.goals set deleted_at = now() where id = 'eeeeeeee-0000-0000-0000-000000000001';

-- 로그인 감사 기록 · 하루 글자 인식 횟수
insert into auth.audit_log_entries (id, payload, created_at) values
  ('f0000000-0000-0000-0000-000000000001', '{}', now() - interval '91 days'),
  ('f0000000-0000-0000-0000-000000000002', '{}', now() - interval '89 days');
insert into public.ocr_usage_daily (user_id, day, calls) values
  ('11111111-1111-1111-1111-111111111111', (now() at time zone 'Asia/Seoul')::date, 3),
  ('11111111-1111-1111-1111-111111111111', (now() at time zone 'Asia/Seoul')::date - 1, 3),
  ('11111111-1111-1111-1111-111111111111', (now() at time zone 'Asia/Seoul')::date - 2, 3);

-- 2) 지금 돌리면: 묘비는 그대로, 오래된 감사 기록 · 지난 날짜 사용량만
select is(
  public.purge_expired(now()),
  '{"records":0,"reviews":0,"quote_cards":0,"goals":0,"user_cover_overrides":0,"purged_rows":0,"auth_audit_log":1,"ocr_usage_daily":1}'::jsonb,
  '지금: 묘비는 남기고 감사 기록 1 · 사용량 1 지움'
);
select ok(
  exists (select 1 from auth.audit_log_entries where id = 'f0000000-0000-0000-0000-000000000002')
  and not exists (select 1 from auth.audit_log_entries where id = 'f0000000-0000-0000-0000-000000000001'),
  '감사 기록: 90일 지난 것만 지움'
);
select is(
  (select count(*)::int from public.ocr_usage_daily),
  2,
  '하루 사용량: 오늘 · 어제만 남김'
);

-- 3) 89일 뒤: 아직 아무것도 영구 삭제하지 않음
select is(
  (public.purge_expired(now() + interval '89 days') ->> 'records')::int
    + (select count(*)::int from public.purged_rows),
  0,
  '89일 뒤: 묘비 유지'
);

-- 4) 91일 뒤: 묘비와 지운 회차의 리뷰를 영구 삭제
select is(
  public.purge_expired(now() + interval '91 days') - 'auth_audit_log' - 'ocr_usage_daily',
  '{"records":1,"reviews":2,"quote_cards":0,"goals":1,"user_cover_overrides":0,"purged_rows":0}'::jsonb,
  '91일 뒤: 회차 1 · 리뷰 2(지운 것 + 지운 회차의 것) · 목표 1'
);
select ok(
  not exists (select 1 from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '지운 회차 영구 삭제'
);
select ok(
  exists (select 1 from public.records where id = 'bbbbbbbb-0000-0000-0000-000000000002')
  and exists (select 1 from public.reviews where id = 'cccccccc-0000-0000-0000-000000000003')
  and exists (select 1 from public.goals where id = 'eeeeeeee-0000-0000-0000-000000000002'),
  '살아 있는 행은 그대로'
);
select is(
  (select record_id from public.quote_cards where id = 'dddddddd-0000-0000-0000-000000000001'),
  null,
  '문장 카드는 남고 지운 회차 연결만 비움'
);
select is(
  (select array_agg(tbl || ':' || id order by tbl, id) from public.purged_rows),
  array[
    'goals:eeeeeeee-0000-0000-0000-000000000001',
    'records:bbbbbbbb-0000-0000-0000-000000000001',
    'reviews:cccccccc-0000-0000-0000-000000000001',
    'reviews:cccccccc-0000-0000-0000-000000000002'
  ],
  '영구 삭제 기록에 id 만 남김'
);

-- 5) 앱 사용자: 지운 id 로 다시 insert 불가 · 기록 · 정리 함수 접근 불가
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select throws_ok(
  $$insert into public.records (id, work_id, round, status)
    values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'planned')$$,
  'P0001',
  null,
  '오래된 큐의 insert 가 영구 삭제한 회차를 되살리지 못함'
);
select throws_ok(
  $$insert into public.goals (id, year, type, target)
    values ('eeeeeeee-0000-0000-0000-000000000001', 2025, 'all', 5)$$,
  'P0001',
  null,
  '영구 삭제한 목표 id 도 거절'
);
select lives_ok(
  $$insert into public.goals (id, year, type, target)
    values ('eeeeeeee-0000-0000-0000-000000000003', 2025, 'all', 5)$$,
  '새 id 로는 같은 해 목표를 다시 만들 수 있음'
);
select throws_ok($$select * from public.purged_rows$$, '42501', null, '영구 삭제 기록은 못 읽음');
select throws_ok($$select public.purge_expired()$$, '42501', null, '정리 함수 실행 불가');

reset role;

-- 6) 기록은 1년 뒤 지움 · 계정 삭제 때 함께 지움
select is(
  (public.purge_expired(now() + interval '91 days' + interval '366 days') ->> 'purged_rows')::int,
  4,
  '영구 삭제 기록 1년 뒤 정리'
);
insert into public.purged_rows (tbl, id, user_id)
values ('records', 'bbbbbbbb-0000-0000-0000-000000000009', '22222222-2222-2222-2222-222222222222');
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
select is((select count(*)::int from public.purged_rows), 0, '계정 삭제 때 기록도 cascade');

-- 7) cron
select is(
  (select schedule || ' ' || command from cron.job where jobname = 'purge-expired'),
  '0 19 * * * select public.purge_expired()',
  'cron: 매일 19:00 UTC (04:00 KST)'
);
select ok(
  not has_function_privilege('service_role', 'public.purge_expired(timestamptz)', 'execute'),
  'service_role 도 정리 함수 실행 불가 (cron 소유자만)'
);

select * from finish();
rollback;
