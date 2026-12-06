-- pgTAP: `npx supabase test db`
-- M6 캘린더 노출 규칙(§2.1 · §2.2) — v_calendar_entries 가 domain/calendar.ts calendarDate() 와 같은 결과인지.
-- 아래 cases:begin ~ cases:end 표는 src/domain/calendar.test.ts 가 읽어 같은 입력으로 calendarDate() 를 돌림.
-- 줄 형식: (번호, 상태, 예정일, 시작일, 완료일, 삭제됨, 기대 표시일)
begin;
select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'book', 'aladin', '9788937460449', '데미안'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', '496243', '기생충');

create temp table cases (n int, status text, planned date, started date, finished date, deleted boolean, expected date);
insert into cases values
-- cases:begin
  (1, 'planned', '2026-03-01', null, null, false, null),
  (2, 'planned', null, null, null, false, null),
  (3, 'in_progress', null, '2026-03-01', null, false, '2026-03-01'),
  (4, 'in_progress', null, null, null, false, null),
  (5, 'done', null, '2026-03-01', '2026-03-10', false, '2026-03-10'),
  (6, 'done', null, '2026-03-01', null, false, null),
  (7, 'done', '2026-02-01', '2026-03-01', '2026-03-10', true, null),
  (8, 'in_progress', '2026-02-01', '2026-02-05', '2026-02-20', false, '2026-02-05'),
  (9, 'planned', null, '2026-02-05', '2026-02-20', false, null),
  (10, 'done', '2026-01-01', null, '2026-01-31', false, '2026-01-31')
-- cases:end
;
grant select on cases to authenticated;

-- 케이스마다 같은 책의 회차 하나 (번호 = 회차)
insert into public.records (id, user_id, work_id, round, status, planned_date, started_date, finished_date, deleted_at)
select ('bbbbbbbb-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid,
  '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', n,
  status, planned, started, finished, case when deleted then now() end
from cases;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select results_eq(
  $$select c.n, v.display_date from cases c
    left join public.v_calendar_entries v on v.record_id = ('bbbbbbbb-0000-0000-0000-' || lpad(c.n::text, 12, '0'))::uuid
    order by c.n$$,
  $$select n, expected from cases order by n$$,
  '케이스 표 — calendarDate() 와 같은 표시일 (안 나오면 null)'
);

select is(
  (select count(*)::int from public.v_calendar_entries where type = 'book'),
  (select count(*)::int from cases where expected is not null),
  '보이는 회차만 뷰에 있고 종류는 작품에서'
);

-- §2.1 예시: 3/1 읽는 중 → 3/10 읽음. 3월 범위로 조회하면 3/10 하나만
insert into public.records (id, work_id, round, status, started_date)
values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000002', 1, 'in_progress', '2026-03-01');

select results_eq(
  $$select display_date from public.v_calendar_entries
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002' and display_date between '2026-03-01' and '2026-03-31'$$,
  $$values ('2026-03-01'::date)$$,
  '읽는 중: 시작일 3/1 에 표시'
);

update public.records set status = 'done', finished_date = '2026-03-10'
where id = 'cccccccc-0000-0000-0000-000000000001';

select results_eq(
  $$select display_date from public.v_calendar_entries
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002' and display_date between '2026-03-01' and '2026-03-31'$$,
  $$values ('2026-03-10'::date)$$,
  '읽음으로 바꾸면 3/10 만 남음 (시작일은 데이터로만 보존)'
);

select is(
  (select started_date from public.records where id = 'cccccccc-0000-0000-0000-000000000001'),
  '2026-03-01'::date, '이전 상태 날짜는 레코드에 남음'
);

update public.records set status = 'planned' where id = 'cccccccc-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.v_calendar_entries where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'),
  0, '예정으로 되돌리면 캘린더에서 빠짐'
);

-- 사용자 B: 남의 캘린더는 안 보임
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select count(*)::int from public.v_calendar_entries), 0, '다른 사용자 캘린더는 안 보임');

select * from finish();
rollback;
