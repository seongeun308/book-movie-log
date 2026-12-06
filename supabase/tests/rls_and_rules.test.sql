-- pgTAP: `npx supabase test db`
-- 다른 사용자 기록 격리, 리뷰는 완료 회차에만, 상태 되돌리면 리뷰 숨김/복원, 캘린더 뷰 규칙
begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'book', 'aladin', '9788937460449', '데미안');

-- 로컬 seed(sample_1000.sql)의 샘플 사용자가 있어도 되도록, 이 테스트에서 만든 두 사용자만 셈
select is(
  (select count(*)::int from public.profiles
   where user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2, '가입하면 프로필이 생김'
);

-- 사용자 A로 로그인
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

insert into public.records (id, work_id, round, status, started_date)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'in_progress', '2026-03-01');

select throws_ok(
  $$insert into public.reviews (record_id, one_liner) values ('bbbbbbbb-0000-0000-0000-000000000001', '아직 읽는 중')$$,
  '23514', null, '진행 중 회차에는 리뷰를 쓸 수 없음'
);

select is(
  (select display_date from public.v_calendar_entries where record_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '2026-03-01'::date, '진행 중 → 시작일에 표시'
);

update public.records set status = 'done', finished_date = '2026-03-10' where id = 'bbbbbbbb-0000-0000-0000-000000000001';

select is(
  (select display_date from public.v_calendar_entries where record_id = 'bbbbbbbb-0000-0000-0000-000000000001'),
  '2026-03-10'::date, '완료로 바꾸면 완료일만 표시 (§2.1 예시)'
);

insert into public.reviews (id, record_id, one_liner)
values ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '좋았다');
select pass('완료 회차에는 리뷰 작성 가능');

update public.records set status = 'in_progress' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select hidden from public.reviews where id = 'cccccccc-0000-0000-0000-000000000001'), true, '완료 → 진행 중: 리뷰 숨김');

update public.records set status = 'done' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
select is((select hidden from public.reviews where id = 'cccccccc-0000-0000-0000-000000000001'), false, '다시 완료: 리뷰 복원');

select throws_ok(
  $$insert into public.works (type, source, source_id, title) values ('movie', 'tmdb', '1', 'x')$$,
  '42501', null, '외부 작품은 사용자가 직접 쓸 수 없음'
);

-- 사용자 B로 전환
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.records), 0, '다른 사용자 기록은 안 보임');
select is((select count(*)::int from public.reviews), 0, '다른 사용자 리뷰는 안 보임');
select is((select count(*)::int from public.v_work_summary), 0, '요약 뷰도 RLS 적용');

select * from finish();
rollback;
