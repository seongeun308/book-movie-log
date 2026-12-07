-- Phase 2 ⑦ 관람 방식 · 태그 — records.medium · records.tags (컬럼은 초기 스키마에 이미 있음)
-- 앱 규칙과 같게: domain/medium.ts ALL_MEDIUMS · domain/tags.ts normalizeTag / TAGS_PER_RECORD / TAG_MAX_LENGTH.
-- 한쪽을 바꾸면 다른 쪽도.

-- 관람 · 독서 방식: 영화 극장/OTT/TV·디스크, 책 종이책/전자책/오디오북. 비우면 null
alter table public.records
  add constraint records_medium_check
    check (medium is null or medium in ('theater', 'ott', 'tv', 'paper', 'ebook', 'audio'));

-- 태그 모양: 10개까지, 하나는 1~20자 · 앞뒤 공백 없음 · '#'로 시작하지 않음, 같은 태그(대소문자 무시) 중복 없음.
-- check 제약에는 하위 쿼리를 못 써서 불변 함수로 둠 (테이블을 읽지 않는 순수 함수)
create function public.valid_record_tags(tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(tags), 0) <= 10
    and coalesce((
      select bool_and(
        t is not null
        and t = btrim(t)
        and char_length(t) between 1 and 20
        and left(t, 1) <> '#'
      ) and count(distinct lower(t)) = count(*)
      from unnest(tags) as t
    ), true)
$$;

-- API 로 부를 일은 없음 (check 제약 평가에는 테이블 소유자 권한이 아니라 EXECUTE 가 필요 → authenticated 는 남김)
revoke execute on function public.valid_record_tags(text[]) from anon;

alter table public.records
  add constraint records_tags_check check (public.valid_record_tags(tags));
