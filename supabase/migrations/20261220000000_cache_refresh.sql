-- 외부 API 공유 캐시 주기 갱신 (IMPLEMENTATION §2.1 refresh-works · §9 TMDB 6개월 캐시 제한 · M2-SETUP 카카오 영구 저장 금지)
--
-- pg_cron 이 하루 1번(18:30 UTC = 03:30 KST) pg_net 으로 Edge Function refresh-works 를 부름.
-- 함수가 무엇을 · 언제 · 몇 개 갱신할지는 domain/cacheRefresh.ts (Vitest) — 아래 cache_refresh_due 와 대상 조건이 같아야 함.
--   tmdb_work      works    type 'movie' · source 'tmdb' · 숫자 id         150일마다 (TMDB 약관 1.C 6개월 안쪽)
--   tmdb_person    people   전부                                          150일마다
--   kakao_edition  editions source 'kakao' · isbn13 있음 (국중도 서지 없던 판본) 30일마다 (카카오 운영정책 5조 20호)
--   kakao_book     works    type 'book' · source 'kakao' · ISBN13 id     30일마다
--
-- cache_refresh  갱신하지 못한 항목만 남는 기록 (성공하면 지움). 실패 횟수 · 마지막 시도 · 다음 시도 시각,
--                원본에서 사라졌는지(source_missing — 지우지 않고 표시, 90일 뒤 다시 확인).
--                사라진 TMDB 영화는 6개월 기한이 지나면 TMDB 값만 비우고 purged_at 을 남김(제목 등 서지 사실은 남김),
--                사라진 TMDB 인물은 people 행을 지움 (domain/cacheRefresh TMDB_WORK_PURGE · TMDB_PERSON_PURGE).
--                작품 테이블에 컬럼을 두지 않은 이유: 실패를 적을 때마다 works.updated_at 이 바뀌면
--                앱 동기화(sync_pull_works)가 바뀐 것 없는 작품을 다시 받음.
--                서버(service role)만 읽고 씀 — 앱에는 열지 않음.
--
-- 비밀값은 이 파일에 넣지 않음. Vault 에 사용자가 직접 넣음 (안내: supabase/functions/refresh-works/README.md):
--   refresh_works_url          https://<ref>.supabase.co/functions/v1/refresh-works
--   refresh_works_cron_secret  Edge Function secret CRON_SECRET 과 같은 값
-- 둘이 없으면 invoke_refresh_works 는 경고만 남기고 건너뜀 (로컬 · 등록 전).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ───────────────────────── 실패 · 사라짐 기록 ─────────────────────────

create table public.cache_refresh (
  kind text not null check (kind in ('tmdb_work', 'tmdb_person', 'kakao_edition', 'kakao_book')),
  -- works.id · editions.id (uuid 문자열) / people.tmdb_id (숫자 문자열)
  key text not null check (btrim(key) <> ''),
  attempted_at timestamptz not null,
  failures integer not null default 0 check (failures >= 0),
  next_attempt_at timestamptz not null,
  source_missing boolean not null default false,
  -- 사라진 TMDB 영화의 TMDB 값(포스터 · 소개 · 출연진 …)을 약관 기한(6개월)이 지나 비운 시각 (domain shouldPurgeMissing)
  purged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (kind, key)
);

create trigger set_updated_at before update on public.cache_refresh
  for each row execute function public.set_updated_at();

alter table public.cache_refresh enable row level security;
-- 정책 없음: anon · authenticated 는 아무것도 못 함. service role 은 RLS 를 우회
revoke all on public.cache_refresh from public, anon, authenticated;
grant all on public.cache_refresh to service_role;

-- ───────────────────────── 오래된 순 고르기 ─────────────────────────

-- 종류별로 fetched_at 이 오래된 순(받은 적 없음이 먼저) — 부분 인덱스로 큰 테이블에서도 앞부분만 읽음
create index works_tmdb_fetched_at_idx on public.works (fetched_at nulls first)
  where type = 'movie' and source = 'tmdb';
create index works_kakao_book_fetched_at_idx on public.works (fetched_at nulls first)
  where type = 'book' and source = 'kakao';
create index editions_kakao_fetched_at_idx on public.editions (fetched_at nulls first)
  where source = 'kakao';
create index people_fetched_at_idx on public.people (fetched_at);
-- 아직 비우지 않은 사라진 항목 (매일 비우기 단계가 읽음)
create index cache_refresh_missing_idx on public.cache_refresh (kind)
  where source_missing and purged_at is null;

/**
 * 갱신할 항목 — p_stale_before 보다 먼저 받은 것(또는 받은 시각 없음) 중 실패 · 사라짐 뒤 기다리는 중이 아닌 것,
 * 오래된 순 p_limit 개. 주기(p_stale_before)는 domain/cacheRefresh 가 정해 넘김.
 */
create or replace function public.cache_refresh_due(
  p_kind text,
  p_stale_before timestamptz,
  p_now timestamptz,
  p_limit integer
)
returns table (key text, fetched_at timestamptz, failures integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.key, t.fetched_at, coalesce(s.failures, 0)
  from (
    select w.id::text as key, w.fetched_at
    from public.works w
    where p_kind = 'tmdb_work' and w.type = 'movie' and w.source = 'tmdb' and w.source_id ~ '^\d+$'
    union all
    select w.id::text, w.fetched_at
    from public.works w
    where p_kind = 'kakao_book' and w.type = 'book' and w.source = 'kakao' and w.source_id ~ '^\d{13}$'
    union all
    select e.id::text, e.fetched_at
    from public.editions e
    where p_kind = 'kakao_edition' and e.source = 'kakao' and e.isbn13 is not null
    union all
    select p.tmdb_id::text, p.fetched_at
    from public.people p
    where p_kind = 'tmdb_person'
  ) t
  left join public.cache_refresh s on s.kind = p_kind and s.key = t.key
  where (t.fetched_at is null or t.fetched_at < p_stale_before)
    and (s.next_attempt_at is null or s.next_attempt_at <= p_now)
  order by t.fetched_at asc nulls first
  limit greatest(least(p_limit, 500), 0);
$$;

revoke execute on function public.cache_refresh_due(text, timestamptz, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.cache_refresh_due(text, timestamptz, timestamptz, integer)
  to service_role;

-- ───────────────────────── cron ─────────────────────────

/**
 * Vault 의 URL · 비밀값으로 refresh-works 를 부름 (pg_net — 비동기, 요청 id 를 돌려줌).
 * 없으면 경고만 남기고 null. cron 작업(소유자 postgres)만 부르도록 다른 역할의 실행 권한을 뺌.
 */
create or replace function public.invoke_refresh_works()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'refresh_works_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'refresh_works_cron_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    raise warning 'refresh-works: Vault 에 refresh_works_url · refresh_works_cron_secret 이 없어 건너뜀';
    return null;
  end if;
  return net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    -- 함수는 최대 150초(무료 플랜 벽시계) — 응답을 기다리는 동안 연결을 끊지 않게
    timeout_milliseconds := 150000
  );
end;
$$;

revoke execute on function public.invoke_refresh_works() from public, anon, authenticated, service_role;

-- 같은 이름이면 덮어씀 (다시 적용해도 하나)
select cron.schedule('refresh-works', '30 18 * * *', 'select public.invoke_refresh_works()');
