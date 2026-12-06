-- M5 리스트 · 내 기록 텍스트 검색 (PLANNING §4.4 "제목, 리뷰, 문장")
-- 앱 domain/review.ts matchesQuery · domain/workList.ts matchesText 와 같은 규칙:
--   NFC 정규화 → 소문자 → 공백 제거 후 "부분 문자열 포함". 한두 글자 검색("봄")도 맞아야 해서
--   유사도(%) 대신 LIKE 를 쓰고, 세 글자 이상이면 pg_trgm GIN 인덱스가 받쳐 줌.

create extension if not exists pg_trgm with schema extensions;

-- 검색용 정규화 — 인덱스 식과 검색 식이 같아야 인덱스를 탐
create or replace function public.search_norm(s text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(regexp_replace(normalize(s, NFC), '\s+', '', 'g'));
$$;

create index works_title_trgm_idx on public.works
  using gin (public.search_norm(title) extensions.gin_trgm_ops);
create index works_original_title_trgm_idx on public.works
  using gin (public.search_norm(original_title) extensions.gin_trgm_ops)
  where original_title is not null;
create index reviews_one_liner_trgm_idx on public.reviews
  using gin (public.search_norm(one_liner) extensions.gin_trgm_ops)
  where deleted_at is null and one_liner is not null;
-- 감상평은 굵게 표시(**)를 뗀 글자로 (앱 plainBody)
create index reviews_body_trgm_idx on public.reviews
  using gin (public.search_norm(replace(body, '**', '')) extensions.gin_trgm_ops)
  where deleted_at is null and body is not null;
create index quote_cards_text_trgm_idx on public.quote_cards
  using gin (public.search_norm(text) extensions.gin_trgm_ops)
  where deleted_at is null;

-- 내 기록에서 검색어가 들어간 작품 — 어디서 찾았는지(title | review | quote)와 함께.
-- security invoker: 호출자 RLS 그대로(본인 기록·리뷰·카드만). 숨긴 리뷰·지운 회차·지운 카드는 제외.
create or replace function public.search_my_records(q text)
returns table (work_id uuid, matched text[])
language sql
stable
security invoker
set search_path = ''
as $$
  with needle as (
    select '%' || replace(replace(replace(public.search_norm(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' as p
    where coalesce(public.search_norm(q), '') <> ''
  ),
  hits as (
    select r.work_id, 'title' as kind
    from public.records r
    join public.works w on w.id = r.work_id
    cross join needle n
    where r.deleted_at is null
      and (public.search_norm(w.title) like n.p or public.search_norm(w.original_title) like n.p)
    union
    select r.work_id, 'review'
    from public.reviews rv
    join public.records r on r.id = rv.record_id
    cross join needle n
    where rv.deleted_at is null and not rv.hidden and r.deleted_at is null
      and (public.search_norm(rv.one_liner) like n.p or public.search_norm(replace(rv.body, '**', '')) like n.p)
    union
    select c.work_id, 'quote'
    from public.quote_cards c
    cross join needle n
    where c.deleted_at is null
      and public.search_norm(c.text) like n.p
      and exists (select 1 from public.records r where r.work_id = c.work_id and r.deleted_at is null)
  )
  select h.work_id, array_agg(h.kind order by h.kind)
  from hits h
  group by h.work_id;
$$;

revoke execute on function public.search_my_records(text) from public, anon;
grant execute on function public.search_my_records(text) to authenticated;
grant execute on function public.search_norm(text) to authenticated;

-- ───────────────────────── v_work_summary 성능 (결과·열은 그대로) ─────────────────────────
-- 리뷰·문장 수를 행마다 하위 쿼리로 세던 것을 작품별로 한 번에 묶어 셈.
-- 1,000작품 샘플에서 통계가 없을 때(대량 등록 직후) 12초 → 수십 ms. 열 순서·의미는 초기 스키마와 같음.
create or replace view public.v_work_summary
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
),
review_counts as (
  select ar.user_id, ar.work_id, count(*)::int as n
  from public.reviews rv
  join alive ar on ar.id = rv.record_id
  where rv.deleted_at is null and not rv.hidden
  group by ar.user_id, ar.work_id
),
quote_counts as (
  select q.user_id, q.work_id, count(*)::int as n
  from public.quote_cards q
  where q.deleted_at is null
  group by q.user_id, q.work_id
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
  coalesce(rc.n, 0) as review_count,
  coalesce(qc.n, 0) as quote_count
from latest l
join agg a on a.user_id = l.user_id and a.work_id = l.work_id
join public.works w on w.id = l.work_id
left join review_counts rc on rc.user_id = l.user_id and rc.work_id = l.work_id
left join quote_counts qc on qc.user_id = l.user_id and qc.work_id = l.work_id;
