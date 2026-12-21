-- pgTAP: `npx supabase test db`
-- 진행률 상한 (domain/progress.ts 와 같은 규칙)
begin;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local');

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

-- ── 웹 글자 인식은 브라우저 안 — 사용량 표 · 예약 함수는 없음 (20261224000000) ──
reset role;
select hasnt_table('public', 'ocr_usage_monthly', '월 사용량 표 없음');
select hasnt_table('public', 'ocr_usage_daily', '일 사용량 표 없음');
select hasnt_function('public', 'reserve_ocr_call', '예약 함수 없음');

select * from finish();
rollback;
