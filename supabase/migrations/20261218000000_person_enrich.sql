-- 인물 데이터 보강: 한국어 약력·출생지(위키백과 · 위키데이터) · 영화 출처 맞춰 보기(TMDB ↔ KOBIS) · 전거 없음 다시 조회
--
-- people / authors (공유 캐시)
--   biography_source   약력을 어디서 가져왔는지 — 'tmdb' | 'wikipedia' (한국어 TMDB 약력이 없으면 한국어 위키백과 요약)
--   birthplace_source  출생지 — 'tmdb' | 'wikidata' (TMDB 출생지에 한글이 없으면 위키데이터 P19 의 한국어 이름)
--   wiki_url           약력을 가져온 한국어 위키백과 문서 (CC BY-SA — 화면 출처 링크)
--   wikidata_id        위키데이터 항목 (Q…) — 영화 인물은 TMDB external_ids, 저자는 LOD owl:sameAs
--   cache_version      저장 모양 버전 — 함수의 domain/person PERSON_CACHE_VERSION(2) 보다 낮으면 7일이 안 지나도 다시 받음.
--                      기존 행은 1 → 다음에 열 때 한국어 약력·출생지로 한 번 다시 받음
--   authors.biography  저자는 전거에 약력이 없어 위키백과 요약만 (없으면 null)
--
-- works.cross_checked_at  다른 영화 출처와 맞춰 본 시각 (domain/workInfo needsCrossCheck · domain/movieMatch).
--   KOBIS 영화는 TMDB 영화와 짝지어 감독·출연에 tmdbId, 한국 TMDB 영화(제작국 KR)는 KOBIS 로 한국어 배역명.
--   짝이 없어도 시각을 남겨 다시 묻지 않음. 외부 호출 실패면 null 그대로 → 다음에 상세를 열 때 다시.
--
-- works.creators 저자 항목 (jsonb, 스키마 그대로): kac: null 에 kacCheckedAt(조회 시각) · kacMisses(연속 없음 횟수)를 더함.
--   30일 → 60 → 120 → 최대 180일 간격으로 상세를 열 때 다시 조회 (domain/workInfo isKacRecheckDue).
--   통계 RPC·목록·캘린더·백업은 role·name 만 읽으므로 영향 없음.
alter table public.people
  add column biography_source text check (biography_source in ('tmdb', 'wikipedia')),
  add column birthplace_source text check (birthplace_source in ('tmdb', 'wikidata')),
  add column wiki_url text check (wiki_url ~ '^https://ko\.wikipedia\.org/wiki/'),
  add column wikidata_id text check (wikidata_id ~ '^Q[1-9][0-9]*$'),
  add column cache_version smallint not null default 1;

alter table public.authors
  add column biography text,
  add column biography_source text check (biography_source in ('wikipedia')),
  add column wiki_url text check (wiki_url ~ '^https://ko\.wikipedia\.org/wiki/'),
  add column wikidata_id text check (wikidata_id ~ '^Q[1-9][0-9]*$'),
  add column cache_version smallint not null default 1;

alter table public.works
  add column cross_checked_at timestamptz;
