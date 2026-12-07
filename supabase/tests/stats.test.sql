-- pgTAP: `npx supabase test db`
-- Phase 2 ④ 통계 집계 RPC (stats_overview · stats_all_time) — domain/statsCharts.ts 와 같은 규칙
begin;
select plan(22);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title, runtime, creators, common_genres) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'movie', 'tmdb', '1', '여러 번 본 영화', 120,
    '[{"role":"director","name":"봉준호"}]', array['drama', 'thriller']),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', '2', '두 번째 영화', 100,
    '[{"role":"director","name":"봉준호"}]', array['drama']),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'book', 'kakao', '3', '긴 책', null,
    '[{"role":"author","name":"한강"},{"role":"translator","name":"번역가"}]', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'book', 'kakao', '4', '날짜 없는 책', null, '[]', array['novel']),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'movie', 'tmdb', '5', '남의 영화', 90, '[]', array['sf']);

insert into public.editions (id, work_id, source, source_id, page_count) values
  ('eeeeeeee-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'kakao', '3', 300);

insert into public.records (id, user_id, work_id, edition_id, round, status, started_date, finished_date, rating, deleted_at) values
  -- 영화 1: 2026년에 두 번(3.0 → 5.0), 2027년에 한 번 더(1.0) — 2026 대표 평점은 5.0
  ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 1, 'done', null, '2026-03-01', 3.0, null),
  ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 2, 'done', null, '2026-03-01', 5.0, null),
  ('bbbbbbbb-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', null, 3, 'done', null, '2027-01-10', 1.0, null),
  -- 영화 2: 평점 없는 최신 회차 + 평점 있는 앞 회차
  ('bbbbbbbb-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', null, 1, 'done', null, '2026-05-02', 4.0, null),
  ('bbbbbbbb-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', null, 2, 'done', null, '2026-05-03', null, null),
  -- 지운 회차는 어디에도 안 셈
  ('bbbbbbbb-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', null, 3, 'done', null, '2026-05-04', 0.5, now()),
  -- 책: 시작~완료 10일, 300쪽
  ('bbbbbbbb-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'eeeeeeee-0000-0000-0000-000000000003', 1, 'done', '2026-05-01', '2026-05-10', 4.5, null),
  -- 날짜 없는 완료 — 전체 기간에만
  ('bbbbbbbb-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000004', null, 1, 'done', null, null, null, null),
  -- 읽는 중은 완료 집계에서 빠짐 (회차 수에는 들어감)
  ('bbbbbbbb-0000-0000-0000-000000000009', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', null, 2, 'in_progress', '2026-06-01', null, null, null),
  -- 다른 사용자
  ('bbbbbbbb-0000-0000-0000-000000000010', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000005', null, 1, 'done', null, '2026-03-01', 5.0, null);

insert into public.reviews (user_id, record_id, one_liner) values
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001', '좋았다'),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000007', '길었다'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000010', '남의 리뷰');
insert into public.quote_cards (user_id, work_id, record_id, text) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000007', '문장');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

create temp table y2026 on commit drop as
  select public.stats_overview('2026-01-01', '2026-12-31', 'month') as o;
create temp table everything on commit drop as
  select public.stats_overview(null, null, 'year') as o, public.stats_all_time() as a;

-- 완료 수 · 시간 · 쪽수 — 회차마다
select is(
  (select (c->>'rounds')::int from y2026, jsonb_array_elements(o->'counts') c where c->>'type' = 'movie'),
  4, '2026 영화 완료 회차 4 (같은 작품 두 번 · 지운 회차 · 다음 해 제외)'
);
select is(
  (select (c->>'works')::int from y2026, jsonb_array_elements(o->'counts') c where c->>'type' = 'movie'),
  2, '작품 수는 2'
);
select is(
  (select (c->>'minutes')::int from y2026, jsonb_array_elements(o->'counts') c where c->>'type' = 'movie'),
  440, '관람 시간은 회차마다 러닝타임 합 (120·2 + 100·2)'
);
select is(
  (select (c->>'pages')::int from y2026, jsonb_array_elements(o->'counts') c where c->>'type' = 'book'),
  300, '쪽수는 그 회차 판본 쪽수'
);
select is(
  (select (c->>'read_days')::numeric from y2026, jsonb_array_elements(o->'counts') c where c->>'type' = 'book'),
  10.0, '완독 평균 일수 — 시작일 포함'
);
select is(
  (select (c->>'rounds')::int from everything, jsonb_array_elements(o->'counts') c where c->>'type' = 'book'),
  2, '전체 기간은 날짜 없는 완료까지'
);

-- 추이
select is(
  (select (t->>'n')::int from y2026, jsonb_array_elements(o->'timeline') t
    where t->>'bucket' = '2026-05-01' and t->>'type' = 'movie'),
  2, '5월 영화 2회차 (월 묶음)'
);
select is(
  (select array_agg(distinct t->>'bucket' order by t->>'bucket') from everything, jsonb_array_elements(o->'timeline') t),
  array['2026-01-01', '2027-01-01'], '연 묶음 — 날짜 없는 완료는 추이에 없음'
);

-- 대표 평점 (작품당 하나)
select is(
  (select jsonb_agg(r order by r->>'type', (r->>'rating')::numeric) from y2026, jsonb_array_elements(o->'ratings') r),
  '[{"n": 1, "type": "book", "rating": 4.5}, {"n": 1, "type": "movie", "rating": 4.0}, {"n": 1, "type": "movie", "rating": 5.0}]'::jsonb,
  '2026 평점 분포: 영화 1은 그해 최신 5.0, 영화 2는 평점 있는 앞 회차 4.0'
);
select is(
  (select array_agg((r->>'rating')::numeric order by (r->>'rating')::numeric)
    from everything, jsonb_array_elements(o->'ratings') r where r->>'type' = 'movie'),
  array[1.0, 4.0]::numeric[], '전체 기간이면 영화 1 대표 평점은 3회차 1.0'
);
select is(
  (select array_agg(f->>'title') from y2026, jsonb_array_elements(o->'five_star') f),
  array['여러 번 본 영화'], '2026 ★5.0 작품'
);

-- 장르 · 사람 — 작품마다 한 번
select is(
  (select (g->>'n')::int from y2026, jsonb_array_elements(o->'genres') g
    where g->>'genre' = 'drama' and g->>'type' = 'movie'),
  2, '드라마 영화 2편 (두 번 본 작품도 한 번)'
);
select is(
  (select (g->>'n')::int from y2026, jsonb_array_elements(o->'genres') g
    where g->>'genre' = 'etc' and g->>'type' = 'book'),
  1, '장르가 비면 기타'
);
select is(
  (select jsonb_agg(p order by p->>'role') from y2026, jsonb_array_elements(o->'people') p),
  '[{"n": 1, "name": "한강", "role": "author"}, {"n": 2, "name": "봉준호", "role": "director"}]'::jsonb,
  '감독·작가만, 작품 수로 (번역가 제외)'
);

-- 전체 기간 전용
select is((select (a->>'first_date')::date from everything), '2026-03-01'::date, '첫 기록일 = 가장 이른 완료일');
select is((select (a->>'reviews')::int from everything), 2, '리뷰 수 — 본인 것만');
select is((select (a->>'quotes')::int from everything), 1, '문장 수');
select is(
  (select jsonb_agg(jsonb_build_array(v->>'title', (v->>'rounds')::int)) from everything, jsonb_array_elements(a->'revisited') v),
  '[["여러 번 본 영화", 3], ["긴 책", 2], ["두 번째 영화", 2]]'::jsonb,
  '여러 번 찾은 작품 — 회차 많은 순(같으면 최근 순), 지운 회차 제외, 진행 중 회차 포함'
);
select is((select (a->'longest'->>'days')::int from everything), 10, '가장 오래 읽은 책 10일');
select is(
  (select a->'busiest' from everything),
  '{"n": 2, "book": 0, "date": "2026-03-01", "movie": 2}'::jsonb,
  '하루에 가장 많이 본 날'
);
select is(
  (select jsonb_agg((m->>'nth')::int) from everything, jsonb_array_elements(a->'milestones') m),
  '[1]'::jsonb, '이정표 — 첫 기록'
);

-- 권한
reset role;
set local role anon;
select throws_ok(
  $$select public.stats_overview(null, null, 'year')$$,
  '42501', null, 'anon 은 실행 못 함'
);

select * from finish();
rollback;
