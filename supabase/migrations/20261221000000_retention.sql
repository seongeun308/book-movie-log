-- 보존 기간 정리 (개인정보 처리방침 "보유 기간 · 파기") — 기간 값은 앱 domain/retention.ts 와 같음
--
-- pg_cron 이 하루 1번(19:00 UTC = 04:00 KST, refresh-works 30분 뒤) public.purge_expired() 를 부름:
--   1) 소프트 삭제 행(records · reviews · quote_cards · goals · user_cover_overrides 의 deleted_at)
--      서버가 받은 지(server_updated_at) 90일 지나면 영구 삭제. deleted_at 은 기기 시계라 기준으로 쓰지 않음.
--      묘비는 오프라인 동기화가 다른 기기에 삭제를 알리는 표시 — 앱은 60일 넘게 받지 못했으면 전체 재동기화하고,
--      로컬 묘비도 60일에 먼저 지움 (domain DEVICE_SYNC_HORIZON_DAYS = 90 - 시계 여유 30).
--      지운 회차에 달린 리뷰는 on delete cascade 로 함께 지워지므로 미리 기록에 넣고 지움.
--      문장 카드의 record_id 는 on delete set null → 그 카드의 server_updated_at 이 바뀌어 기기들이 다시 받음.
--   2) purged_rows — 영구 삭제한 행 id(내용 없음)를 1년 둠. 응답을 받지 못한 채 오래 쌓인 insert 가
--      같은 id 로 다시 올라와 지운 행을 되살리지 않도록 insert 트리거가 막음.
--   3) auth.audit_log_entries(로그인 감사 기록) 90일
--   4) ocr_usage_daily(사용자별 하루 글자 인식 횟수) — 오늘 한도만 보므로 오늘 · 어제(서울)만 남김
--
-- 계정 삭제 때는 auth.users cascade 로 purged_rows · ocr_usage_daily 도 함께 지워짐.

-- ───────────────────────── 기간 (domain/retention.ts RETENTION_DAYS) ─────────────────────────

create or replace function public.retention_days(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'soft_delete' then 90
    when 'purge_log' then 365
    when 'auth_audit_log' then 90
    when 'ocr_usage_daily' then 2
  end
$$;

revoke execute on function public.retention_days(text) from public, anon, authenticated;
grant execute on function public.retention_days(text) to service_role;

-- ───────────────────────── 영구 삭제 기록 ─────────────────────────

create table public.purged_rows (
  tbl text not null check (tbl in ('records', 'reviews', 'quote_cards', 'goals', 'user_cover_overrides')),
  id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  purged_at timestamptz not null default now(),
  primary key (tbl, id)
);

create index purged_rows_purged_at_idx on public.purged_rows (purged_at);
create index purged_rows_user_idx on public.purged_rows (user_id);

alter table public.purged_rows enable row level security;
-- 정책 없음: 앱 역할은 읽기 · 쓰기 불가. 아래 트리거(security definer)와 cron 만
revoke all on public.purged_rows from public, anon, authenticated;
grant all on public.purged_rows to service_role;

/**
 * 영구 삭제한 id 로 다시 insert 하면 거절 — 오래된 쓰기 큐가 지운 행을 되살리지 않게.
 * 앱 동기화는 이 오류(P0001 → 400)를 'rejected' 로 분류해 큐 항목을 버리고 로컬 행도 지움.
 */
create or replace function public.block_purged_reinsert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.purged_rows p where p.tbl = tg_table_name and p.id = new.id) then
    raise exception 'purged_row: 보존 기간이 지나 영구 삭제된 행이에요.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.block_purged_reinsert() from public, anon, authenticated;

create trigger block_purged_reinsert before insert on public.records
  for each row execute function public.block_purged_reinsert();
create trigger block_purged_reinsert before insert on public.reviews
  for each row execute function public.block_purged_reinsert();
create trigger block_purged_reinsert before insert on public.quote_cards
  for each row execute function public.block_purged_reinsert();
create trigger block_purged_reinsert before insert on public.goals
  for each row execute function public.block_purged_reinsert();
create trigger block_purged_reinsert before insert on public.user_cover_overrides
  for each row execute function public.block_purged_reinsert();

-- ───────────────────────── 정리 ─────────────────────────

-- 영구 삭제 대상 고르기용 (묘비만)
create index records_purge_idx on public.records (server_updated_at) where deleted_at is not null;
create index reviews_purge_idx on public.reviews (server_updated_at) where deleted_at is not null;
create index quote_cards_purge_idx on public.quote_cards (server_updated_at) where deleted_at is not null;
create index goals_purge_idx on public.goals (server_updated_at) where deleted_at is not null;
create index user_cover_overrides_purge_idx on public.user_cover_overrides (server_updated_at)
  where deleted_at is not null;
create index ocr_usage_daily_day_idx on public.ocr_usage_daily (day);

/**
 * 보존 기간이 지난 행을 지우고 지운 수를 돌려줌. p_now 는 pgTAP 용 (cron 은 기본값 now()).
 * 소유자(postgres) 권한으로 돎 — auth.audit_log_entries 삭제 권한이 postgres 에 있음 (로컬 · 원격 확인).
 */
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
  v_log int;
  v_audit int := 0;
  v_ocr int;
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

  -- 오늘(서울) 포함 retention_days('ocr_usage_daily') 일만 남김 — reserve_ocr_call 의 v_day 와 같은 기준
  delete from public.ocr_usage_daily
  where day <= (p_now at time zone 'Asia/Seoul')::date - public.retention_days('ocr_usage_daily');
  get diagnostics v_ocr = row_count;

  return jsonb_build_object(
    'records', v_records, 'reviews', v_reviews, 'quote_cards', v_quotes, 'goals', v_goals,
    'user_cover_overrides', v_covers, 'purged_rows', v_log, 'auth_audit_log', v_audit,
    'ocr_usage_daily', v_ocr
  );
end;
$$;

-- cron 작업(소유자 postgres)만
revoke execute on function public.purge_expired(timestamptz) from public, anon, authenticated, service_role;

-- 같은 이름이면 덮어씀 (다시 적용해도 하나)
select cron.schedule('purge-expired', '0 19 * * *', 'select public.purge_expired()');
