-- 책 저자 인물 상세 (28 · W21 2차): 국립중앙도서관 LOD 저자 전거 공유 캐시 + 작품 저자에 전거번호
--
-- authors         저자 전거(KAC…) 한 명 = 한 행. author Edge Function(service role)만 채우고, 로그인 사용자는 읽기만.
--                 영화 인물(people, TMDB 정수 id)과 키가 겹치지 않게 테이블을 나눔.
--                 books 는 LOD 저서를 판본 묶기·선집 제외로 정리한 목록 [{title, isbn13, year, publisher, editions}]
--                 (domain/author pickAuthorBooks). 카카오 결과(표지)는 영구 저장 금지라 여기 넣지 않고 요청마다 붙임.
--                 fetched_at 이 7일 지나면 함수가 다시 받음 (domain/person isPersonStale 과 같은 주기).
--                 이름 기반(전거 없음) 저자는 저장하지 않음 — 카카오 검색 결과뿐이라.
--
-- works.creators 저자 항목에 kac 를 더함 — jsonb 라 스키마는 그대로.
--   [{role:'author', name, kac?}]   kac 키 없음 = 아직 조회 전, null = 조회했지만 전거 없음, 'KAC…' = 전거
--   import-work 가 ISBN 으로 LOD 1회 조회해 채움, 이미 저장된 책은 상세를 열 때 한 번 (domain/workInfo missingAuthority).
--   통계 RPC(people 순위)·목록·캘린더·백업은 role·name 만 읽으므로 영향 없음.
create table public.authors (
  kac text primary key check (kac ~ '^KAC[0-9]{6,}$'),
  -- 전거 표목 (외국 저자는 "Harari, Yuval Noah")
  label text not null check (btrim(label) <> ''),
  birth_year integer check (birth_year between 1 and 3000),
  jobs text[] not null default '{}',
  photo_url text,
  isni text,
  books jsonb not null default '[]' check (jsonb_typeof(books) = 'array'),
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.authors
  for each row execute function public.set_updated_at();

-- 공유 캐시: works · people 처럼 로그인 사용자는 읽기만, 쓰기는 Edge Function(service role, RLS 우회)만
alter table public.authors enable row level security;
create policy "read authors" on public.authors for select to authenticated using (true);

revoke all on public.authors from anon, authenticated;
grant select on public.authors to authenticated;
grant all on public.authors to service_role;
