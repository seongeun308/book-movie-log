-- 웹 글자 인식을 브라우저 안(PaddleOCR)으로 옮김 — Google Cloud Vision 사용량 상한이 필요 없어짐.
-- 20261213000000_ocr_usage_progress 의 사용량 표 · 예약 함수와, 20261221000000_retention 의
-- ocr_usage_daily 정리 단계를 걷어냄. 진행률 상한(records_current_page_check)은 그대로.
-- 원격에서 Edge Function `ocr` 삭제 · 시크릿 GOOGLE_VISION_API_KEY 해제는 따로 (supabase/ENVIRONMENTS.md).

-- ───────────────────────── 보존 기간 (domain/retention.ts RETENTION_DAYS) ─────────────────────────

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
  end
$$;

-- ───────────────────────── 정리 작업 (ocr_usage_daily 단계 제외, 나머지는 그대로) ─────────────────────────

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


  return jsonb_build_object(
    'records', v_records, 'reviews', v_reviews, 'quote_cards', v_quotes, 'goals', v_goals,
    'user_cover_overrides', v_covers, 'purged_rows', v_log, 'auth_audit_log', v_audit
  );
end;
$$;

-- ───────────────────────── 글자 인식 사용량 ─────────────────────────

drop function public.reserve_ocr_call(uuid);
drop function public.ocr_quota_decision(int, int);
drop table public.ocr_usage_daily;
drop table public.ocr_usage_monthly;
