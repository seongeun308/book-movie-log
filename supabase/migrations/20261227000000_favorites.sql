-- 찜 — 기록(records)과 별개로 작품 단위로 담아 두는 표시. 앱 domain/favorite.ts · domain/sync.ts 와 같은 규칙.
--   · 사용자 + 작품당 한 행. 풀기는 deleted_at, 다시 찜하면 같은 행을 되살림(중복 행 없음).
--   · favorited_at = 찜한 시각("최근 찜한 순"). 되살리면 새로 찍힘 — created_at 은 처음 만든 시각 그대로.
--   · 회차 · 상태를 만들지 않으므로 v_work_summary · v_calendar_entries · 통계에는 나오지 않음.
--   · 기록을 추가 · 수정 · 삭제해도 찜은 그대로 (records 와 이어지는 트리거 · FK 없음).

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id uuid not null references public.works (id) on delete cascade,
  edition_id uuid references public.editions (id) on delete set null,  -- 책: 고른 판본 (목록 표지)
  favorited_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint favorites_user_id_work_id_key unique (user_id, work_id)
);

create index favorites_user_synced_idx on public.favorites (user_id, server_updated_at);
create index favorites_work_idx on public.favorites (work_id);
create index favorites_edition_idx on public.favorites (edition_id) where edition_id is not null;
create index favorites_purge_idx on public.favorites (server_updated_at) where deleted_at is not null;

-- ───────────────────────── 찜한 시각 (domain/favorite.ts) ─────────────────────────

-- 되살릴 때 앱이 찜한 시각을 보내지 않으면 now(). 앞선 기기 시계가 늘 맨 앞을 차지하지 않게 미래는 자름
create or replace function public.set_favorited_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.deleted_at is not null and new.deleted_at is null
     and new.favorited_at is not distinct from old.favorited_at then
    new.favorited_at := now();
  end if;
  new.favorited_at := least(coalesce(new.favorited_at, now()), now());
  return new;
end;
$$;

create trigger set_favorited_at before insert or update on public.favorites
  for each row execute function public.set_favorited_at();
create trigger set_sync_times before insert or update on public.favorites
  for each row execute function public.set_sync_times();
create trigger block_purged_reinsert before insert on public.favorites
  for each row execute function public.block_purged_reinsert();

-- ───────────────────────── RLS · GRANT ─────────────────────────

alter table public.favorites enable row level security;

create policy "select own" on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));
-- 작품 · 판본은 내가 볼 수 있는 것만 (works · editions 의 RLS 가 그대로 적용됨 → 남의 직접 등록 작품은 안 됨),
-- 판본은 그 작품의 것만
create policy "insert own" on public.favorites for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.works w where w.id = favorites.work_id)
    and (
      favorites.edition_id is null
      or exists (
        select 1 from public.editions e
        where e.id = favorites.edition_id and e.work_id = favorites.work_id
      )
    )
  );
create policy "update own" on public.favorites for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.works w where w.id = favorites.work_id)
    and (
      favorites.edition_id is null
      or exists (
        select 1 from public.editions e
        where e.id = favorites.edition_id and e.work_id = favorites.work_id
      )
    )
  );

revoke all on public.favorites from public, anon, authenticated;
grant select, insert, update on public.favorites to authenticated;
grant all on public.favorites to service_role;

-- ───────────────────────── 동기화: 찜만 한 작품 · 판본도 받기 ─────────────────────────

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
        and (p_since is null or w.updated_at > p_since or o.server_updated_at > p_since))
    or exists (
      select 1 from public.favorites f
      where f.work_id = w.id and f.user_id = (select auth.uid())
        and (p_since is null or w.updated_at > p_since or f.server_updated_at > p_since));
$$;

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
        and (p_since is null or e.updated_at > p_since or o.server_updated_at > p_since))
    or exists (
      select 1 from public.favorites f
      where f.work_id = e.work_id and f.user_id = (select auth.uid())
        and (p_since is null or e.updated_at > p_since or f.server_updated_at > p_since));
$$;

-- ───────────────────────── 보존 기간 (20261221 · 20261224 에 favorites 추가) ─────────────────────────

alter table public.purged_rows drop constraint purged_rows_tbl_check;
alter table public.purged_rows add constraint purged_rows_tbl_check
  check (tbl in ('records', 'reviews', 'quote_cards', 'goals', 'user_cover_overrides', 'favorites'));

create or replace function public.purge_expired(p_now timestamptz default now())
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cutoff timestamptz := p_now - make_interval(days => public.retention_days('soft_delete'));
  v_records int;
  v_reviews int;
  v_quotes int;
  v_goals int;
  v_covers int;
  v_favorites int;
  v_log int;
  v_audit int := 0;
  v_record_ids uuid[];
begin
  -- 지울 회차 (그 회차의 리뷰는 cascade 로 함께 지워지므로 기록에 넣음)
  select coalesce(array_agg(id), '{}') into v_record_ids from public.records
  where deleted_at is not null and server_updated_at < v_cutoff;

  insert into public.purged_rows (tbl, id, user_id, purged_at)
  select 'records', id, user_id, p_now from public.records where id = any (v_record_ids)
  union all
  select 'reviews', rv.id, rv.user_id, p_now from public.reviews rv
  where (rv.deleted_at is not null and rv.server_updated_at < v_cutoff)
     or rv.record_id = any (v_record_ids)
  union all
  select 'quote_cards', id, user_id, p_now from public.quote_cards
  where deleted_at is not null and server_updated_at < v_cutoff
  union all
  select 'goals', id, user_id, p_now from public.goals
  where deleted_at is not null and server_updated_at < v_cutoff
  union all
  select 'user_cover_overrides', id, user_id, p_now from public.user_cover_overrides
  where deleted_at is not null and server_updated_at < v_cutoff
  union all
  select 'favorites', id, user_id, p_now from public.favorites
  where deleted_at is not null and server_updated_at < v_cutoff
  on conflict (tbl, id) do nothing;

  delete from public.reviews rv
  where (rv.deleted_at is not null and rv.server_updated_at < v_cutoff)
     or rv.record_id = any (v_record_ids);
  get diagnostics v_reviews = row_count;

  delete from public.quote_cards where deleted_at is not null and server_updated_at < v_cutoff;
  get diagnostics v_quotes = row_count;

  delete from public.goals where deleted_at is not null and server_updated_at < v_cutoff;
  get diagnostics v_goals = row_count;

  delete from public.user_cover_overrides where deleted_at is not null and server_updated_at < v_cutoff;
  get diagnostics v_covers = row_count;

  delete from public.favorites where deleted_at is not null and server_updated_at < v_cutoff;
  get diagnostics v_favorites = row_count;

  delete from public.records where id = any (v_record_ids);
  get diagnostics v_records = row_count;

  delete from public.purged_rows
  where purged_at < p_now - make_interval(days => public.retention_days('purge_log'));
  get diagnostics v_log = row_count;

  -- 로그인 감사 기록 — 권한이 없는 환경이면 건너뛰고 나머지 정리는 그대로
  begin
    delete from auth.audit_log_entries
    where created_at < p_now - make_interval(days => public.retention_days('auth_audit_log'));
    get diagnostics v_audit = row_count;
  exception when insufficient_privilege then
    raise warning 'purge_expired: auth.audit_log_entries 삭제 권한이 없어 건너뜀';
  end;

  return jsonb_build_object(
    'records', v_records, 'reviews', v_reviews, 'quote_cards', v_quotes, 'goals', v_goals,
    'user_cover_overrides', v_covers, 'favorites', v_favorites, 'purged_rows', v_log, 'auth_audit_log', v_audit
  );
end;
$$;
