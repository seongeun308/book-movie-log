-- 작품 상세 정보 늘리기 (04 · W3): 작품 소개 · 주요 출연진
--
-- overview        책: 카카오 contents / 영화: TMDB overview(ko-KR, 비면 en-US). KOBIS 는 없음
-- cast_members    영화 주요 출연진 [{name, character}] 상위 8명 (domain/workInfo pickCast).
--                 creators 에 넣지 않음 — creators 는 통계 감독·저자 순위, 목록·캘린더·백업이 "감독/저자"로 읽음
-- info_fetched_at 소개·출연진을 외부에서 받아 본 시각. null 이면 아직 → 상세를 열 때 import-work refresh 로 한 번 채움
--                 (domain/workInfo needsInfoRefresh). 받았는데 소개가 없던 작품도 시각이 있어 다시 묻지 않음
--
-- works 는 공유 캐시라 서버(import-work, service role)만 채움. 고칠 때 updated_at 이 바뀌므로
-- 앱 로컬 DB 는 sync_pull_works(select w.*) 로 새 컬럼을 그대로 받음 — 함수는 바꿀 것 없음.
alter table public.works
  add column overview text,
  add column cast_members jsonb not null default '[]'
    check (jsonb_typeof(cast_members) = 'array'),
  add column info_fetched_at timestamptz;
