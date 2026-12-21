-- pgTAP: `npx supabase test db`
-- 이번 달 목표 (20261225000000_monthly_goals.sql · domain/goal.ts)
begin;
select plan(8);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.goals (year, type, target) values (2026, 'book', 50)$$,
  '올해 목표 (month 없음)'
);
select lives_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'book', 5, 12), (2026, 'book', 4, 11)$$,
  '같은 해 · 종류라도 달이 다르면 따로'
);
select lives_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'movie', 3, 12)$$,
  '종류가 다르면 같은 달도 따로'
);
select throws_ok(
  $$insert into public.goals (year, type, target) values (2026, 'book', 40)$$,
  '23505', null,
  '올해 목표는 하나 (month null 끼리도 겹침)'
);
select throws_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'book', 6, 12)$$,
  '23505', null,
  '같은 달 목표는 하나'
);
select throws_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'book', 6, 13)$$,
  '23514', null,
  '달은 1~12'
);
select throws_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'book', 0, 1)$$,
  '23514', null,
  '달 목표도 1 이상'
);

-- 다른 사용자는 같은 해 · 종류 · 달을 따로 가짐
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok(
  $$insert into public.goals (year, type, target, month) values (2026, 'book', 5, 12)$$,
  '유일 제약은 사용자마다'
);

select * from finish();
rollback;
