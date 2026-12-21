-- 이번 달 목표 (domain/goal.ts 와 같은 규칙)
--   month null  = 올해 목표 (지금까지의 행)
--   month 1~12  = 그해 그달 목표 — 사용자가 직접 정함. 올해 목표와 맞추는 판단(예상 연간)은 앱 domain 에서.
-- 유일: 사용자 · 해 · 종류 · 달 하나씩 (올해 목표는 month null 끼리도 하나 — nulls not distinct)

alter table public.goals add column month int check (month between 1 and 12);

alter table public.goals drop constraint goals_user_id_year_type_key;
alter table public.goals add constraint goals_user_id_year_type_month_key
  unique nulls not distinct (user_id, year, type, month);
