-- 작품 상세 덧붙임 정보 (04 · W3): 책 목차 · 영화 원작 책
--
-- toc               책 목차 — 국립중앙도서관 ISBN 서지(seoji) BOOK_TB_CNT(_URL)를 정리한 텍스트 (domain/workExtras normalizeToc).
--                   한 줄에 한 항목, 앞 공백 두 칸이면 하위 항목. 출판사가 낸 책만 있어 대부분 null
-- based_on          영화 원작 책 [{isbn13, title, authors, translators, publisher, date, coverUrl, groupKey}] 최대 3권.
--                   TMDB 원작자 + 카카오 제목 검색에서 제목·저자가 맞을 때만 (domain/workExtras pickSourceBooks)
-- extras_fetched_at 둘을 외부에서 받아 본 시각. null 이거나 30일이 지났으면 상세를 열 때 work-extras 로 다시
--                   (domain/workExtras needsExtras — 카카오 결과 영구 저장 금지, 신간 목차는 나중에 들어옴)
--
-- "이 저자의 다른 책"은 저장하지 않음 — 저자 상세(author 함수 · authors 캐시)를 그대로 씀.
-- works 는 공유 캐시라 서버(work-extras, service role)만 채움. 고칠 때 updated_at 이 바뀌므로
-- 앱 로컬 DB 는 sync_pull_works(select w.*) 로 새 컬럼을 그대로 받음.
alter table public.works
  add column if not exists toc text check (toc is null or char_length(toc) <= 20000),
  add column if not exists based_on jsonb not null default '[]'
    check (jsonb_typeof(based_on) = 'array' and jsonb_array_length(based_on) <= 3),
  add column if not exists extras_fetched_at timestamptz;
