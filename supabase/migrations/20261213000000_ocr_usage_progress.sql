-- Phase 2 ⑤ OCR · 바코드 · 진행률
-- 1) 진행률: records.current_page (초기 스키마에 있음) 에 상한 — domain/progress.ts CURRENT_PAGE_MAX 와 같게
-- 2) 웹 글자 인식(Google Cloud Vision) 사용량 카운터 — domain/ocrQuota.ts 와 같게. 한쪽을 바꾸면 다른 쪽도.
--    Edge Function `ocr` 가 service role 로 reserve_ocr_call 을 불러 한 건을 예약한 뒤에만 Vision 을 부름.
--    사진은 저장하지 않음 (PLANNING §6 보안/개인정보).

-- ───────────────────────── 1) 진행률 ─────────────────────────

alter table public.records drop constraint records_current_page_check;
alter table public.records
  add constraint records_current_page_check
    check (current_page is null or current_page between 0 and 99999);

-- ───────────────────────── 2) 글자 인식 사용량 ─────────────────────────

-- 서비스 전체 월 사용량. 달은 Google 결제 기준(미국 태평양 시간)으로 끊음
create table public.ocr_usage_monthly (
  month date primary key check (extract(day from month) = 1),
  calls int not null default 0 check (calls >= 0),
  updated_at timestamptz not null default now()
);

-- 사용자별 하루 사용량. 하루는 한국 시간
create table public.ocr_usage_daily (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  calls int not null default 0 check (calls >= 0),
  primary key (user_id, day)
);

-- RLS 켜고 정책은 두지 않음 → API 역할(anon·authenticated)은 읽기·쓰기 모두 불가, service role 만
alter table public.ocr_usage_monthly enable row level security;
alter table public.ocr_usage_daily enable row level security;
revoke all on public.ocr_usage_monthly, public.ocr_usage_daily from anon, authenticated;

-- domain/ocrQuota.ts ocrQuotaDecision 과 같은 판단 (OCR_MONTHLY_CAP = 900, OCR_DAILY_PER_USER = 20)
create function public.ocr_quota_decision(month_calls int, user_day_calls int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when month_calls >= 900 then 'month_full'
    when user_day_calls >= 20 then 'day_full'
    else 'ok'
  end
$$;

-- 한 건 예약: 상한 안이면 월·일 카운트를 올리고 'ok', 아니면 올리지 않고 'month_full' / 'day_full'.
-- 월 행을 잠가 동시에 불려도 상한을 넘지 않음
create function public.reserve_ocr_call(p_user uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_month date := date_trunc('month', now() at time zone 'America/Los_Angeles')::date;
  v_day date := (now() at time zone 'Asia/Seoul')::date;
  v_month_calls int;
  v_day_calls int;
  v_decision text;
begin
  if p_user is null then
    raise exception 'user required' using errcode = '22004';
  end if;

  insert into public.ocr_usage_monthly (month) values (v_month) on conflict (month) do nothing;
  select calls into v_month_calls from public.ocr_usage_monthly where month = v_month for update;
  select calls into v_day_calls from public.ocr_usage_daily where user_id = p_user and day = v_day;

  v_decision := public.ocr_quota_decision(v_month_calls, coalesce(v_day_calls, 0));
  if v_decision <> 'ok' then
    return v_decision;
  end if;

  update public.ocr_usage_monthly set calls = calls + 1, updated_at = now() where month = v_month;
  insert into public.ocr_usage_daily (user_id, day, calls) values (p_user, v_day, 1)
  on conflict (user_id, day) do update set calls = public.ocr_usage_daily.calls + 1;
  return 'ok';
end
$$;

-- service role(Edge Function) 만 실행. 사용자가 직접 부르면 다른 사람 몫을 쓰거나 카운트를 올릴 수 있으므로
revoke execute on function public.reserve_ocr_call(uuid) from public, anon, authenticated;
grant execute on function public.reserve_ocr_call(uuid) to service_role;
revoke execute on function public.ocr_quota_decision(int, int) from public, anon, authenticated;
grant execute on function public.ocr_quota_decision(int, int) to service_role;
