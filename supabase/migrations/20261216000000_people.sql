-- 영화 인물 상세 (28 · W21): TMDB 인물 공유 캐시 + 작품의 감독·출연에 인물 id
--
-- people          TMDB 인물 한 명 = 한 행. person Edge Function(service role)만 채우고, 로그인 사용자는 읽기만.
--                 directing / acting 은 정리된 작품 목록 [{movieId, title, originalTitle, releaseDate, posterPath, character}]
--                 (domain/person pickDirecting · pickActing — 최신순, 본인 출연 제외, 중복 제거).
--                 fetched_at 이 7일 지나면 함수가 다시 받음 (domain/person isPersonStale).
--                 사용자 기록과 잇지 않음 — 내 상태 배지 · MY 는 함수와 앱이 사용자 권한으로 따로 계산.
--
-- works.creators · cast_members 항목에 tmdbId(정수) 를 더함 — jsonb 라 스키마는 그대로.
--   creators      [{role, name, tmdbId?}]   tmdbId 는 TMDB 영화 감독만
--   cast_members  [{name, character, tmdbId?}]
--   통계 RPC(people 순위)·목록·캘린더·백업은 role·name 만 읽으므로 영향 없음.
--   이미 저장된 TMDB 영화는 상세를 열 때 import-work refresh 가 한 번 더 받아 채움 (domain/workInfo needsInfoRefresh).
create table public.people (
  tmdb_id integer primary key check (tmdb_id > 0),
  name text not null check (btrim(name) <> ''),
  original_name text,
  profile_path text,
  birthday date,
  deathday date,
  place_of_birth text,
  -- TMDB known_for_department (Directing · Acting …)
  known_for text,
  biography text,
  directing jsonb not null default '[]' check (jsonb_typeof(directing) = 'array'),
  acting jsonb not null default '[]' check (jsonb_typeof(acting) = 'array'),
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.people
  for each row execute function public.set_updated_at();

-- 공유 캐시: works 처럼 로그인 사용자는 읽기만, 쓰기는 Edge Function(service role, RLS 우회)만
alter table public.people enable row level security;
create policy "read people" on public.people for select to authenticated using (true);

-- auto expose 꺼짐 · 환경 기본 권한에 기대지 않고 명시 (20261205000000_api_grants · 20261209000000_harden_privileges)
revoke all on public.people from anon, authenticated;
grant select on public.people to authenticated;
grant all on public.people to service_role;
