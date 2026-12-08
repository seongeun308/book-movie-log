-- Phase 2 ① 오프라인 · 동기화 (IMPLEMENTATION §5-1, SCREENS 26) — 앱 domain/sync.ts 와 같은 규칙
--
-- 두 시각을 나눔
--   updated_at        마지막으로 "고친" 시각. 앱(오프라인 큐)이 보낸 기기 시각을 그대로 받되 미래면 now() 로 자름.
--                     최근 수정 우선 병합(LWW)의 기준 — 앱은 `update … where updated_at <= 보낸 시각` 으로만 고침.
--   server_updated_at 서버가 그 행을 마지막으로 받은 시각(항상 now()). 다른 기기가 증분으로 받아 갈 때의 커서.
--                     오프라인에서 몇 시간 전에 고친 행이 늦게 올라와도 커서 뒤로 빠지지 않게 updated_at 과 따로 둠.
-- 웹·Edge Function 처럼 updated_at 을 보내지 않는 쓰기는 지금처럼 now().

-- ───────────────────────── 1) server_updated_at ─────────────────────────

alter table public.records add column server_updated_at timestamptz not null default now();
alter table public.reviews add column server_updated_at timestamptz not null default now();
alter table public.quote_cards add column server_updated_at timestamptz not null default now();
alter table public.goals add column server_updated_at timestamptz not null default now();
alter table public.user_cover_overrides add column server_updated_at timestamptz not null default now();
alter table public.profiles add column server_updated_at timestamptz not null default now();

create index records_user_synced_idx on public.records (user_id, server_updated_at);
create index reviews_user_synced_idx on public.reviews (user_id, server_updated_at);
create index quote_cards_user_synced_idx on public.quote_cards (user_id, server_updated_at);
create index goals_user_synced_idx on public.goals (user_id, server_updated_at);
create index user_cover_overrides_user_synced_idx on public.user_cover_overrides (user_id, server_updated_at);
create index works_updated_idx on public.works (updated_at);
create index editions_updated_idx on public.editions (updated_at);

-- ───────────────────────── 2) 시각 트리거 ─────────────────────────

-- 인자: 서버가 스스로 계산하는 컬럼(예: reviews.hidden). 그 컬럼만 바뀐 update 는 "고친 것"이 아니라 updated_at 을 그대로 둠
-- (sync_review_visibility 가 리뷰를 숨겨도 오프라인에서 쓴 리뷰 수정이 LWW 에서 지지 않게)
create or replace function public.set_sync_times()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  derived text[] := coalesce(tg_argv::text[], '{}');
begin
  new.server_updated_at := now();
  if tg_op = 'INSERT' then
    new.updated_at := least(coalesce(new.updated_at, now()), now());
  elsif new.updated_at is distinct from old.updated_at then
    -- 앱이 보낸 수정 시각 (미래 시각은 서버 시각으로 자름 — 기기 시계가 앞서 있어도 영원히 이기지 않게)
    new.updated_at := least(new.updated_at, now());
  elsif (to_jsonb(new) - derived - 'updated_at' - 'server_updated_at')
        = (to_jsonb(old) - derived - 'updated_at' - 'server_updated_at') then
    -- 서버 계산 컬럼만 바뀜 → 수정 시각 유지
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger set_updated_at on public.records;
drop trigger set_updated_at on public.reviews;
drop trigger set_updated_at on public.quote_cards;
drop trigger set_updated_at on public.goals;
drop trigger set_updated_at on public.user_cover_overrides;
drop trigger set_updated_at on public.profiles;

create trigger set_sync_times before insert or update on public.records
  for each row execute function public.set_sync_times();
create trigger set_sync_times before insert or update on public.reviews
  for each row execute function public.set_sync_times('hidden');
create trigger set_sync_times before insert or update on public.quote_cards
  for each row execute function public.set_sync_times();
create trigger set_sync_times before insert or update on public.goals
  for each row execute function public.set_sync_times();
create trigger set_sync_times before insert or update on public.user_cover_overrides
  for each row execute function public.set_sync_times();
create trigger set_sync_times before insert or update on public.profiles
  for each row execute function public.set_sync_times();

-- works · editions(공유 캐시)는 서버만 고치므로 set_updated_at(now()) 그대로

-- ───────────────────────── 3) 공유 캐시 증분 받기 ─────────────────────────

-- 내 기록·문장·표지가 가리키는 작품만. p_since 이후 작품이 바뀌었거나, 그 작품을 가리키는 내 행이 새로 생겼으면 포함
-- (다른 기기에서 오래전에 등록된 작품을 처음 기록해도 받아 가게). p_since null = 전부.
create or replace function public.sync_pull_works(p_since timestamptz)
returns setof public.works
language sql
stable
security invoker
set search_path = ''
as $$
  select w.*
  from public.works w
  where exists (
      select 1 from public.records r
      where r.work_id = w.id and r.user_id = (select auth.uid())
        and (p_since is null or w.updated_at > p_since or r.server_updated_at > p_since))
    or exists (
      select 1 from public.quote_cards q
      where q.work_id = w.id and q.user_id = (select auth.uid())
        and (p_since is null or w.updated_at > p_since or q.server_updated_at > p_since))
    or exists (
      select 1 from public.user_cover_overrides o
      where o.work_id = w.id and o.user_id = (select auth.uid())
        and (p_since is null or w.updated_at > p_since or o.server_updated_at > p_since));
$$;

-- 내 작품의 판본 전부 (04 상세는 그 작품의 판본을 모두 보여 줌)
create or replace function public.sync_pull_editions(p_since timestamptz)
returns setof public.editions
language sql
stable
security invoker
set search_path = ''
as $$
  select e.*
  from public.editions e
  where exists (
      select 1 from public.records r
      where r.work_id = e.work_id and r.user_id = (select auth.uid())
        and (p_since is null or e.updated_at > p_since or r.server_updated_at > p_since))
    or exists (
      select 1 from public.quote_cards q
      where q.work_id = e.work_id and q.user_id = (select auth.uid())
        and (p_since is null or e.updated_at > p_since or q.server_updated_at > p_since))
    or exists (
      select 1 from public.user_cover_overrides o
      where o.edition_id = e.id and o.user_id = (select auth.uid())
        and (p_since is null or e.updated_at > p_since or o.server_updated_at > p_since));
$$;

revoke execute on function public.sync_pull_works(timestamptz) from public, anon;
revoke execute on function public.sync_pull_editions(timestamptz) from public, anon;
grant execute on function public.sync_pull_works(timestamptz) to authenticated;
grant execute on function public.sync_pull_editions(timestamptz) to authenticated;
