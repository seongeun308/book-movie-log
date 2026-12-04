-- 초기 스키마 — IMPLEMENTATION §3 / PLANNING §5
-- 원칙(§0-A): 클라이언트 UUID, 모든 행 updated_at, 사용자 데이터는 소프트 삭제(deleted_at)
-- 날짜 규칙(§2.2): 상태 날짜는 date, 시각이 필요한 곳만 timestamptz

-- ───────────────────────── 공통 함수 ─────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ───────────────────────── 공통 장르 ─────────────────────────

create table public.common_genres (
  id text primary key,
  name_ko text not null,
  color text not null,
  sort int not null
);

create table public.genre_mappings (
  source text not null,              -- tmdb | aladin
  source_genre text not null,        -- tmdb: 장르 ID, aladin: 분류 경로 키워드
  common_genre text not null references public.common_genres (id),
  primary key (source, source_genre)
);

-- ───────────────────────── 작품·판본 (공유 캐시) ─────────────────────────

create table public.works (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('movie', 'book')),          -- 'series' 는 나중에 추가
  source text not null check (source in ('tmdb', 'kobis', 'aladin', 'kakao', 'manual')),
  source_id text,
  title text not null,
  original_title text,
  release_date date,                                             -- 개봉일 / 책은 최초 출간일
  normalized_key text,                                           -- 책: 정규화 제목 + 저자 (domain/edition.ts)
  creators jsonb not null default '[]',                          -- [{role:'director'|'author'|'translator', name}]
  genres text[] not null default '{}',
  common_genres text[] not null default '{}',
  cover_url text,
  palette text[],                                                -- 영화 포스터 대표색 2~4개
  runtime int check (runtime is null or runtime > 0),
  country text,
  created_by uuid references auth.users (id) on delete cascade,  -- manual 작품만: 만든 사용자에게만 보임
  fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_id),
  check ((source = 'manual') = (created_by is not null))
);

create index works_normalized_key_idx on public.works (normalized_key) where normalized_key is not null;

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works (id) on delete cascade,
  source text not null check (source in ('aladin', 'kakao', 'nl', 'manual')),
  source_id text,
  isbn13 text unique check (isbn13 is null or isbn13 ~ '^\d{13}$'),
  edition_label text,                                            -- "10주년 리커버", "양장"
  publisher text,
  published_date date,
  translator text,
  cover_url text,
  palette text[],
  spine_color text,
  page_count int check (page_count is null or page_count > 0),
  height_mm int,
  width_mm int,
  thickness_mm int,
  created_by uuid references auth.users (id) on delete cascade,
  fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((source = 'manual') = (created_by is not null))
);

create index editions_work_id_idx on public.editions (work_id);

-- ───────────────────────── 사용자 데이터 ─────────────────────────

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id uuid not null references public.works (id),
  edition_id uuid references public.editions (id),
  round int not null check (round >= 1),
  status text not null check (status in ('planned', 'in_progress', 'done')),
  planned_date date,
  started_date date,
  finished_date date,
  rating numeric(2, 1) check (rating between 0.5 and 5.0 and rating * 2 = floor(rating * 2)),
  current_page int check (current_page is null or current_page >= 0),
  medium text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, work_id, round)
);

create index records_user_status_idx on public.records (user_id, status) where deleted_at is null;
create index records_user_finished_idx on public.records (user_id, finished_date) where deleted_at is null;
create index records_user_started_idx on public.records (user_id, started_date) where deleted_at is null;
create index records_work_idx on public.records (work_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  record_id uuid not null references public.records (id) on delete cascade,
  one_liner text check (char_length(one_liner) <= 100),
  body text,
  has_spoiler boolean not null default false,
  hidden boolean not null default false,                         -- 회차가 완료가 아니게 되면 true (§2.1)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index reviews_record_idx on public.reviews (record_id);
create index reviews_user_created_idx on public.reviews (user_id, created_at desc) where deleted_at is null;

create table public.quote_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id uuid not null references public.works (id),
  record_id uuid references public.records (id) on delete set null,  -- 작성 회차 → 판본 추적
  text text not null check (char_length(text) > 0),
  page int,
  timecode text,
  character text,
  memo text,
  style jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index quote_cards_user_work_idx on public.quote_cards (user_id, work_id) where deleted_at is null;

create table public.user_cover_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  work_id uuid references public.works (id) on delete cascade,
  edition_id uuid references public.editions (id) on delete cascade,
  cover_image_path text,                                         -- Storage 경로 (사용자 사진, 압축본)
  tmdb_poster_path text,                                         -- 영화: 고른 TMDB 포스터
  spine_color text,
  spine_image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (num_nonnulls(work_id, edition_id) = 1)
);

create unique index user_cover_overrides_work_uq on public.user_cover_overrides (user_id, work_id) where work_id is not null and deleted_at is null;
create unique index user_cover_overrides_edition_uq on public.user_cover_overrides (user_id, edition_id) where edition_id is not null and deleted_at is null;

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year int not null,
  type text not null check (type in ('movie', 'book', 'all')),
  target int not null check (target > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, year, type)
);

-- ───────────────────────── updated_at 트리거 ─────────────────────────

create trigger set_updated_at before update on public.works for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.editions for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.records for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.reviews for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.quote_cards for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.user_cover_overrides for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.goals for each row execute function public.set_updated_at();

-- ───────────────────────── 도메인 규칙 (domain/status.ts 와 같은 규칙) ─────────────────────────

-- 리뷰는 본인의 '완료' 회차에만 새로 쓸 수 있음 (§4.8)
create or replace function public.check_review_record()
returns trigger
language plpgsql
as $$
declare
  rec public.records%rowtype;
begin
  select * into rec from public.records where id = new.record_id;
  if not found or rec.user_id <> new.user_id or rec.deleted_at is not null then
    raise exception 'record not found' using errcode = 'foreign_key_violation';
  end if;
  if tg_op = 'INSERT' and rec.status <> 'done' then
    raise exception '리뷰는 완료한 회차에만 쓸 수 있어요' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' then
    new.hidden := false;
  end if;
  return new;
end;
$$;

create trigger check_review_record
  before insert or update of record_id, user_id on public.reviews
  for each row execute function public.check_review_record();

-- 완료에서 벗어나면 그 회차 리뷰 숨김, 다시 완료면 복원 (§2.1)
create or replace function public.sync_review_visibility()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'done' and new.status <> 'done' then
    update public.reviews set hidden = true where record_id = new.id and not hidden;
  elsif old.status <> 'done' and new.status = 'done' then
    update public.reviews set hidden = false where record_id = new.id and hidden;
  end if;
  return new;
end;
$$;

create trigger sync_review_visibility
  after update of status on public.records
  for each row when (old.status is distinct from new.status)
  execute function public.sync_review_visibility();

-- 첫 로그인 시 프로필 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (user_id, nickname)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'nickname')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── RLS ─────────────────────────

alter table public.common_genres enable row level security;
alter table public.genre_mappings enable row level security;
alter table public.works enable row level security;
alter table public.editions enable row level security;
alter table public.profiles enable row level security;
alter table public.records enable row level security;
alter table public.reviews enable row level security;
alter table public.quote_cards enable row level security;
alter table public.user_cover_overrides enable row level security;
alter table public.goals enable row level security;

create policy "read genres" on public.common_genres for select to authenticated using (true);
create policy "read genre mappings" on public.genre_mappings for select to authenticated using (true);

-- 공유 캐시: 외부 API 작품은 모두 읽기, 직접 등록 작품은 만든 사람만. 외부 작품 쓰기는 Edge Function(service role)만
create policy "read works" on public.works for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));
create policy "insert manual works" on public.works for insert to authenticated
  with check (source = 'manual' and created_by = (select auth.uid()));
create policy "update manual works" on public.works for update to authenticated
  using (created_by = (select auth.uid())) with check (source = 'manual' and created_by = (select auth.uid()));

create policy "read editions" on public.editions for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));
create policy "insert manual editions" on public.editions for insert to authenticated
  with check (source = 'manual' and created_by = (select auth.uid()));
create policy "update manual editions" on public.editions for update to authenticated
  using (created_by = (select auth.uid())) with check (source = 'manual' and created_by = (select auth.uid()));

-- 사용자 데이터: 본인 것만. 삭제는 소프트 삭제(update)로 하므로 delete 정책은 두지 않음
create policy "own profile" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "select own" on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own" on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own" on public.records for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "select own" on public.reviews for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own" on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "select own" on public.quote_cards for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own" on public.quote_cards for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own" on public.quote_cards for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "select own" on public.user_cover_overrides for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own" on public.user_cover_overrides for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own" on public.user_cover_overrides for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "select own" on public.goals for select to authenticated using (user_id = (select auth.uid()));
create policy "insert own" on public.goals for insert to authenticated with check (user_id = (select auth.uid()));
create policy "update own" on public.goals for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ───────────────────────── 뷰 (security_invoker → 호출자 RLS 적용) ─────────────────────────

-- 캘린더 노출 규칙 (§2.2) — domain/calendar.ts calendarDate() 와 같은 결과여야 함
create view public.v_calendar_entries
with (security_invoker = true) as
select
  r.id as record_id,
  r.user_id,
  r.work_id,
  r.edition_id,
  r.round,
  r.status,
  r.rating,
  w.type,
  case r.status when 'in_progress' then r.started_date when 'done' then r.finished_date end as display_date
from public.records r
join public.works w on w.id = r.work_id
where r.deleted_at is null
  and (
    (r.status = 'in_progress' and r.started_date is not null)
    or (r.status = 'done' and r.finished_date is not null)
  );

-- 사용자별 작품 1행: 최신 회차 상태·평점(대표 평점)·판본, 회차 수, 전체 평균, 리뷰·문장 수
create view public.v_work_summary
with (security_invoker = true) as
with alive as (
  select * from public.records where deleted_at is null
),
latest as (
  select distinct on (user_id, work_id) *
  from alive
  order by user_id, work_id, round desc
),
agg as (
  select user_id, work_id, count(*)::int as round_count, round(avg(rating), 1) as average_rating,
    min(created_at) as first_recorded_at
  from alive
  group by user_id, work_id
)
select
  l.user_id,
  l.work_id,
  w.type,
  l.id as latest_record_id,
  l.round as latest_round,
  l.status,
  l.rating,                                                       -- 대표 평점 = 최신 회차 평점 (결정 #8)
  l.edition_id,
  l.planned_date,
  l.started_date,
  l.finished_date,
  a.first_recorded_at,
  greatest(l.updated_at, w.updated_at) as updated_at,
  a.round_count,
  a.average_rating,
  (
    select count(*)::int from public.reviews rv
    join alive ar on ar.id = rv.record_id
    where ar.work_id = l.work_id and ar.user_id = l.user_id and rv.deleted_at is null and not rv.hidden
  ) as review_count,
  (
    select count(*)::int from public.quote_cards q
    where q.work_id = l.work_id and q.user_id = l.user_id and q.deleted_at is null
  ) as quote_count
from latest l
join agg a on a.user_id = l.user_id and a.work_id = l.work_id
join public.works w on w.id = l.work_id;
