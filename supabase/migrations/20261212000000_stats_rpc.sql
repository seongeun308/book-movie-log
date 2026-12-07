-- Phase 2 ④ 통계 확장 — 09 · 09-1 · W6 · W16 집계 RPC (IMPLEMENTATION §5 표 4번)
-- 앱 domain/stats.ts 와 같은 규칙:
--   · 완료 수·시간·쪽수는 회차마다 셈(§2.3). 기간이 있으면 완료일이 그 안인 회차, 기간이 없으면(전체)
--     날짜 없는 완료까지 (PLANNING §2.1).
--   · 평점 분포·평균·★5.0 은 작품당 대표 평점 하나 (결정 #8, SCREENS 110행):
--     그 기간에 센 완료 회차 중 평점이 있는 가장 최근 회차(round 가 큰 것)의 평점 — domain representativeRatings.
--   · 장르·감독·작가는 작품마다 한 번 (여러 번 본 작품 중복 집계 방지). 장르가 비면 '기타'.
-- 범위(전체/영화/책)는 결과에 type 을 붙여 두고 화면이 나눔 — 범위를 바꿔도 다시 부르지 않게.
-- security invoker + auth.uid() 필터: 호출자 RLS 그대로(본인 기록만). anon 실행 권한 없음.

-- 한 기간의 집계. p_from · p_to 가 null 이면 전체 기간.
-- p_bucket: 기록 추이 묶음 단위 — day(주·월) | month(년) | year(전체)
create or replace function public.stats_overview(
  p_from date default null,
  p_to date default null,
  p_bucket text default 'month'
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with done as (
    select r.id, r.work_id, r.round, r.rating, r.edition_id, r.started_date, r.finished_date,
      w.type, w.runtime, w.creators, w.common_genres
    from public.records r
    join public.works w on w.id = r.work_id
    where r.user_id = (select auth.uid())
      and r.deleted_at is null
      and r.status = 'done'
      and (p_from is null or r.finished_date between p_from and coalesce(p_to, p_from))
  ),
  -- 작품마다 한 줄: 대표 평점 · 마지막 완료일 · 마지막 회차 판본(책 표지)
  works_in as (
    select d.work_id, d.type, max(d.finished_date) as last_date,
      (array_agg(d.rating order by d.round desc) filter (where d.rating is not null))[1] as rating,
      (array_agg(d.edition_id order by d.round desc))[1] as edition_id
    from done d
    group by d.work_id, d.type
  ),
  counts as (
    select d.type, count(*)::int as rounds, count(distinct d.work_id)::int as works,
      coalesce(sum(d.runtime) filter (where d.type = 'movie'), 0)::int as minutes,
      coalesce(sum(e.page_count) filter (where d.type = 'book'), 0)::int as pages,
      count(*) filter (where d.type = 'book' and d.started_date is not null
        and d.finished_date >= d.started_date)::int as read_n,
      round(avg(d.finished_date - d.started_date + 1) filter (where d.type = 'book'
        and d.started_date is not null and d.finished_date >= d.started_date), 1) as read_days
    from done d
    left join public.editions e on e.id = d.edition_id
    group by d.type
  ),
  timeline as (
    select to_char(date_trunc(p_bucket, d.finished_date)::date, 'YYYY-MM-DD') as bucket, d.type,
      count(*)::int as n
    from done d
    where d.finished_date is not null and p_bucket in ('day', 'month', 'year')
    group by 1, 2
  ),
  genres as (
    select g.genre, w.type, count(distinct w.id)::int as n
    from (select distinct work_id from done) x
    join public.works w on w.id = x.work_id
    cross join lateral unnest(
      case when cardinality(w.common_genres) > 0 then w.common_genres else array['etc'] end
    ) as g(genre)
    group by 1, 2
  ),
  people as (
    select c->>'role' as role, btrim(c->>'name') as name, count(distinct wi.work_id)::int as n,
      max(wi.last_date) as last_date
    from works_in wi
    join public.works w on w.id = wi.work_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(w.creators) = 'array' then w.creators else '[]'::jsonb end
    ) as c
    where c->>'role' in ('director', 'author') and coalesce(btrim(c->>'name'), '') <> ''
    group by 1, 2
  ),
  people_top as (
    select *, row_number() over (
      partition by role order by n desc, last_date desc nulls last, name
    ) as rn
    from people
  ),
  ratings as (
    select wi.type, wi.rating, count(*)::int as n
    from works_in wi
    where wi.rating is not null
    group by 1, 2
  ),
  five as (
    select wi.work_id, wi.type, wi.last_date, wi.edition_id, w.title, w.creators,
      w.cover_url as work_cover_url, e.cover_url as edition_cover_url
    from works_in wi
    join public.works w on w.id = wi.work_id
    left join public.editions e on e.id = wi.edition_id
    where wi.rating = 5.0
    order by wi.last_date desc nulls last, w.title
    limit 24
  )
  select jsonb_build_object(
    'counts', coalesce((select jsonb_agg(to_jsonb(c)) from counts c), '[]'::jsonb),
    'timeline', coalesce((select jsonb_agg(to_jsonb(t) order by t.bucket, t.type) from timeline t), '[]'::jsonb),
    'genres', coalesce((select jsonb_agg(to_jsonb(g) order by g.n desc, g.genre) from genres g), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('role', p.role, 'name', p.name, 'n', p.n) order by p.role, p.rn)
      from people_top p where p.rn <= 10
    ), '[]'::jsonb),
    'ratings', coalesce((select jsonb_agg(to_jsonb(r) order by r.type, r.rating) from ratings r), '[]'::jsonb),
    'five_star', coalesce((select jsonb_agg(to_jsonb(f) order by f.last_date desc nulls last, f.title) from five f), '[]'::jsonb)
  );
$$;

-- 09-1 · W16 전체 기간에만 있는 것: 첫 기록일, 리뷰·문장 수, 여러 번 찾은 작품, 기록의 순간들
create or replace function public.stats_all_time()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with alive as (
    select r.*, w.type, w.title, w.cover_url as work_cover_url
    from public.records r
    join public.works w on w.id = r.work_id
    where r.user_id = (select auth.uid()) and r.deleted_at is null
  ),
  -- 완료일 순으로 번호를 매긴 완료 회차 (날짜 없는 완료는 순서를 알 수 없어 뺌)
  numbered as (
    select a.*, row_number() over (order by a.finished_date, a.created_at, a.id) as nth
    from alive a
    where a.status = 'done' and a.finished_date is not null
  ),
  revisited as (
    select a.work_id, a.type, a.title, count(*)::int as rounds,
      max(coalesce(a.finished_date, a.started_date, a.planned_date)) as last_date,
      (array_agg(a.edition_id order by a.round desc))[1] as edition_id,
      max(a.work_cover_url) as work_cover_url
    from alive a
    group by a.work_id, a.type, a.title
    having count(*) >= 2
    order by rounds desc, last_date desc nulls last, a.title
    limit 5
  ),
  longest as (
    select a.work_id, a.type, a.title, a.started_date, a.finished_date,
      (a.finished_date - a.started_date + 1) as days
    from alive a
    where a.type = 'book' and a.status = 'done' and a.started_date is not null
      and a.finished_date >= a.started_date
    order by days desc, a.finished_date desc
    limit 1
  ),
  busiest as (
    select n.finished_date as date, count(*)::int as n,
      count(*) filter (where n.type = 'movie')::int as movie,
      count(*) filter (where n.type = 'book')::int as book
    from numbered n
    group by n.finished_date
    order by n desc, n.finished_date desc
    limit 1
  )
  select jsonb_build_object(
    'first_date', (select min(n.finished_date) from numbered n),
    'reviews', (
      select count(*)::int from public.reviews rv
      join alive a on a.id = rv.record_id
      where rv.deleted_at is null and not rv.hidden
    ),
    'quotes', (
      select count(*)::int from public.quote_cards q
      where q.user_id = (select auth.uid()) and q.deleted_at is null
        and exists (select 1 from alive a where a.work_id = q.work_id)
    ),
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nth', n.nth, 'work_id', n.work_id, 'type', n.type, 'title', n.title, 'date', n.finished_date
      ) order by n.nth)
      from numbered n where n.nth in (1, 100, 200, 300, 500, 1000)
    ), '[]'::jsonb),
    'revisited', coalesce((
      select jsonb_agg(jsonb_build_object(
        'work_id', v.work_id, 'type', v.type, 'title', v.title, 'rounds', v.rounds,
        'edition_id', v.edition_id, 'work_cover_url', v.work_cover_url,
        'edition_cover_url', (select e.cover_url from public.editions e where e.id = v.edition_id)
      ) order by v.rounds desc, v.last_date desc nulls last, v.title)
      from revisited v
    ), '[]'::jsonb),
    'longest', (select to_jsonb(l) from longest l),
    'busiest', (select to_jsonb(b) from busiest b)
  );
$$;

revoke execute on function public.stats_overview(date, date, text) from public, anon;
revoke execute on function public.stats_all_time() from public, anon;
grant execute on function public.stats_overview(date, date, text) to authenticated;
grant execute on function public.stats_all_time() to authenticated;
