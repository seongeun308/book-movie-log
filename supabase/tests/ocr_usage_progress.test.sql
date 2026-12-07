-- pgTAP: `npx supabase test db`
-- 진행률 상한 · 웹 글자 인식 사용량 상한 (domain/progress.ts · domain/ocrQuota.ts 와 같은 규칙)
begin;
select plan(17);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000005', 'book', 'kakao', '9788937460449', '데미안');

-- ── 진행률 ──
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.records (id, work_id, round, status)
values ('bbbbbbbb-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000005', 1, 'in_progress');

select lives_ok(
  $$update public.records set current_page = 123 where id = 'bbbbbbbb-0000-0000-0000-000000000005'$$,
  '현재 페이지 저장'
);
select lives_ok(
  $$update public.records set current_page = null where id = 'bbbbbbbb-0000-0000-0000-000000000005'$$,
  '현재 페이지 지우기'
);
select throws_ok(
  $$update public.records set current_page = 100000 where id = 'bbbbbbbb-0000-0000-0000-000000000005'$$,
  '23514', null, '현재 페이지 상한 99999'
);
select throws_ok(
  $$update public.records set current_page = -1 where id = 'bbbbbbbb-0000-0000-0000-000000000005'$$,
  '23514', null, '현재 페이지 음수 불가'
);

-- ── 사용량 테이블 · 함수는 API 역할이 못 씀 ──
select throws_ok(
  $$select * from public.ocr_usage_monthly$$,
  '42501', null, 'authenticated 는 월 사용량을 못 읽음'
);
select throws_ok(
  $$insert into public.ocr_usage_daily (user_id, day, calls) values ('11111111-1111-1111-1111-111111111111', current_date, 0)$$,
  '42501', null, 'authenticated 는 일 사용량을 못 씀'
);
select throws_ok(
  $$select public.reserve_ocr_call('11111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'authenticated 는 reserve_ocr_call 실행 불가'
);
reset role;
select ok(not has_function_privilege('anon', 'public.reserve_ocr_call(uuid)', 'execute'), 'anon 은 reserve_ocr_call 실행 불가');
select ok(has_function_privilege('service_role', 'public.reserve_ocr_call(uuid)', 'execute'), 'service_role 은 실행 가능');

-- ── 판단 (domain ocrQuotaDecision 과 같은 값) ──
select is(public.ocr_quota_decision(0, 0), 'ok', '처음은 ok');
select is(public.ocr_quota_decision(900, 0), 'month_full', '월 900건이면 month_full');
select is(public.ocr_quota_decision(900, 20), 'month_full', '월 상한이 먼저');
select is(public.ocr_quota_decision(899, 20), 'day_full', '하루 20건이면 day_full');

-- ── 예약 ──
set local role service_role;
select is(public.reserve_ocr_call('11111111-1111-1111-1111-111111111111'), 'ok', '한 건 예약');
select is(
  (select calls from public.ocr_usage_daily where user_id = '11111111-1111-1111-1111-111111111111'),
  1,
  '사용자 하루 카운트 1'
);

-- 사용자 하루 상한
update public.ocr_usage_daily set calls = 20 where user_id = '11111111-1111-1111-1111-111111111111';
select is(public.reserve_ocr_call('11111111-1111-1111-1111-111111111111'), 'day_full', '하루 상한이면 예약 안 함');

-- 월 상한 — 다른 사용자도 막힘, 카운트는 그대로
update public.ocr_usage_monthly set calls = 900;
select is(
  public.reserve_ocr_call('22222222-2222-2222-2222-222222222222') || ':' ||
    (select sum(calls) from public.ocr_usage_monthly)::text,
  'month_full:900',
  '월 상한이면 누구도 예약 안 되고 카운트도 그대로'
);

select * from finish();
rollback;
