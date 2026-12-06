-- 로컬 전용 성능 샘플 (M5 · PLANNING §9 "리스트 1,000건 이상") — 원격에 넣지 말 것.
-- supabase/config.jsonc 의 seed.sql_paths 에 넣지 않았으므로 db reset 으로는 들어가지 않음.
-- 넣기:  npm run db:sample   (= npx supabase db query -f supabase/seeds/sample_1000.sql, 로컬 대상)
-- 빼기:  같은 파일을 다시 실행하면 지우고 새로 넣음 (샘플 사용자 · 'sample-' 작품만 건드림)
--
-- 샘플 사용자 sample@local.test (00000000-0000-4000-8000-00000000a001, 비밀번호 sample-local-only) 의 작품 1,000개:
-- 영화 500 · 책 500, 약 15%는 2회차, 3%는 3회차. 상태·날짜(2019~2026)·평점·장르·감독/작가·출판사가 섞여 있고,
-- 완료 회차 30%에 리뷰, 작품 20%에 문장 카드. 리뷰·문장에는 검색해 볼 낱말("바다", "기억", "겨울" 등)이 들어감.

-- supabase db query 는 문장 하나만 받아서 DO 블록 하나로 (전체가 한 트랜잭션)
do $sample$
begin
perform setseed(0.42);

-- ── 지우기 (다시 실행해도 같은 결과)
delete from public.quote_cards where user_id = '00000000-0000-4000-8000-00000000a001';
delete from public.reviews where user_id = '00000000-0000-4000-8000-00000000a001';
delete from public.records where user_id = '00000000-0000-4000-8000-00000000a001';
delete from public.editions where source_id like 'sample-%';
delete from public.works where source_id like 'sample-%';
delete from auth.users where id = '00000000-0000-4000-8000-00000000a001';

-- 비밀번호는 로컬 웹 로그인 화면의 "샘플 계정으로 들어가기"(개발 모드 + 로컬 Supabase 일 때만) 용.
-- src/repositories/auth.ts 의 DEV_SAMPLE_PASSWORD 와 같아야 함. 토큰 칸은 null 이면 GoTrue 가 못 읽어서 '' 로.
insert into auth.users (
  instance_id, id, email, aud, role, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  '00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-00000000a001',
  'sample@local.test', 'authenticated', 'authenticated',
  extensions.crypt('sample-local-only', extensions.gen_salt('bf')), now(),
  '', '', '', '',
  '{"provider":"email","providers":["email"]}', '{}', now(), now()
);
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
  '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000a001',
  '00000000-0000-4000-8000-00000000a001', 'email',
  '{"sub":"00000000-0000-4000-8000-00000000a001","email":"sample@local.test","email_verified":true}',
  now(), now(), now()
);

-- ── 작품 1,000개
create temp table sample_words (i int, word text) on commit drop;
insert into sample_words
select ordinality::int, w from unnest(array[
  '바다', '기억', '겨울', '도시', '여름', '편지', '고양이', '기차', '정원', '비밀',
  '별', '섬', '시간', '거울', '노래', '숲', '바람', '밤', '집', '사랑'
]) with ordinality as w;

create temp table sample_names (i int, name text) on commit drop;
insert into sample_names
select ordinality::int, n from unnest(array[
  '김하늘', '이도윤', '박서연', '최민준', '정수아', '강지호', '조예린', '윤시우', '장하린', '임도현',
  '한유나', '오지훈', '서채원', '신우진', '권소율', '황민서', '안재윤', '송다은', '류건우', '홍지아',
  'Christopher Nolan', 'Greta Gerwig', 'Wong Kar-wai', 'Agnès Varda', 'Hayao Miyazaki',
  'Haruki Murakami', 'Kazuo Ishiguro', 'Toni Morrison', 'Italo Calvino', 'Ursula K. Le Guin'
]) with ordinality as n;

create temp table sample_works on commit drop as
select
  g as n,
  (case when g % 2 = 0 then 'movie' else 'book' end) as type,
  -- 작품 id: 앞부분 고정 + 번호 (uuid v4 모양)
  ('00000000-0000-4000-8000-' || lpad(to_hex(g), 12, '0'))::uuid as id,
  ('00000000-0000-4000-9000-' || lpad(to_hex(g), 12, '0'))::uuid as edition_id,
  1 + floor(random() * 20)::int as w1,
  1 + floor(random() * 20)::int as w2,
  1 + floor(random() * 30)::int as person,
  (array['drama','romance','mystery','thriller','sf','animation','action','essay','novel','humanities','history','etc'])[1 + floor(random() * 12)::int] as g1,
  (array['drama','romance','mystery','thriller','sf','animation','action','essay','novel','humanities','history','etc'])[1 + floor(random() * 12)::int] as g2,
  random() < 0.4 as two_genres,
  (date '1960-01-01' + floor(random() * 24000)::int) as released,
  (array['#4A5A6E','#B49B7E','#7891B6','#B88A78','#8BA185','#706893','#C2A667','#528F99'])[1 + floor(random() * 8)::int] as color
from generate_series(1, 1000) g;

insert into public.works (id, type, source, source_id, title, original_title, release_date, creators, common_genres, palette, runtime)
select
  s.id,
  s.type,
  case s.type when 'movie' then 'tmdb' else 'kakao' end,
  'sample-' || s.n,
  a.word || '의 ' || b.word || ' ' || s.n,
  case when s.type = 'movie' and s.n % 5 = 0 then 'The ' || s.n || 'th Story' end,
  s.released,
  jsonb_build_array(jsonb_build_object('role', case s.type when 'movie' then 'director' else 'author' end, 'name', p.name)),
  case when s.two_genres and s.g1 <> s.g2 then array[s.g1, s.g2] else array[s.g1] end,
  array[s.color],
  case s.type when 'movie' then 80 + floor(random() * 90)::int end
from sample_works s
join sample_words a on a.i = s.w1
join sample_words b on b.i = s.w2
join sample_names p on p.i = s.person;

insert into public.editions (id, work_id, source, source_id, publisher, published_date, palette, page_count)
select
  s.edition_id, s.id, 'kakao', 'sample-' || s.n,
  (array['창비','문학동네','민음사','열린책들','은행나무','위즈덤하우스','한겨레출판','마음산책','알마','문학과지성사'])[1 + floor(random() * 10)::int],
  s.released,
  array[s.color],
  120 + floor(random() * 500)::int
from sample_works s
where s.type = 'book';

-- ── 회차 (1회차 전부 + 15% 2회차 + 3% 3회차)
create temp table sample_rounds on commit drop as
select
  s.id as work_id,
  case when s.type = 'book' then s.edition_id end as edition_id,
  r.round,
  s.n,
  random() as roll,
  (date '2019-01-01' + floor(random() * 2900)::int) as base_date
from sample_works s
cross join lateral (
  select 1 as round
  union all select 2 where s.n % 7 = 0 or s.n % 13 = 0
  union all select 3 where s.n % 33 = 0
) r;

insert into public.records (id, user_id, work_id, edition_id, round, status, planned_date, started_date, finished_date, rating, created_at, updated_at)
select
  gen_random_uuid(),
  '00000000-0000-4000-8000-00000000a001',
  r.work_id,
  r.edition_id,
  r.round,
  st.status,
  case when st.status = 'planned' and r.roll < 0.10 then r.base_date end,
  case when st.status <> 'planned' and r.roll > 0.05 then r.base_date end,
  case when st.status = 'done' and r.roll > 0.08 then least(r.base_date + floor(random() * 30)::int, date '2026-12-06') end,
  case when st.status = 'done' and random() < 0.8 then (1 + floor(random() * 10)::int) / 2.0 end,
  r.base_date::timestamptz + make_interval(hours => r.round),
  r.base_date::timestamptz + make_interval(days => floor(random() * 60)::int, hours => r.round)
from sample_rounds r
cross join lateral (
  -- 지난 회차는 모두 완료, 최신 회차는 예정 15% · 진행 중 20% · 완료 65%
  select case
    when r.round < (select max(round) from sample_rounds x where x.work_id = r.work_id) then 'done'
    when r.roll < 0.15 then 'planned'
    when r.roll < 0.35 then 'in_progress'
    else 'done'
  end as status
) st;

-- ── 리뷰 (완료 회차 30%)
insert into public.reviews (user_id, record_id, one_liner, body, has_spoiler, created_at)
select
  rec.user_id, rec.id,
  a.word || '처럼 오래 남는 ' || case w.type when 'movie' then '영화' else '책' end,
  case when random() < 0.7 then '**' || b.word || '** 장면이 좋았다. 다시 ' || a.word || '을 떠올리게 한다.' end,
  random() < 0.1,
  coalesce(rec.finished_date, date '2026-01-01')::timestamptz + interval '20 hours'
from public.records rec
join public.works w on w.id = rec.work_id
join sample_words a on a.i = 1 + (abs(hashtext(rec.id::text)) % 20)
join sample_words b on b.i = 1 + (abs(hashtext(rec.id::text || 'b')) % 20)
where rec.user_id = '00000000-0000-4000-8000-00000000a001'
  and rec.status = 'done'
  and random() < 0.3;

-- ── 문장 카드 (작품 20%, 1~3장)
insert into public.quote_cards (user_id, work_id, record_id, text, page, created_at)
select
  rec.user_id, rec.work_id, rec.id,
  a.word || '은 언제나 ' || b.word || '보다 먼저 온다 #' || k,
  case when w.type = 'book' then 10 + floor(random() * 300)::int end,
  rec.created_at + make_interval(days => k)
from public.records rec
join public.works w on w.id = rec.work_id
cross join generate_series(1, 3) k
join sample_words a on a.i = 1 + (abs(hashtext(rec.id::text || k)) % 20)
join sample_words b on b.i = 1 + (abs(hashtext(rec.id::text || k || 'q')) % 20)
where rec.user_id = '00000000-0000-4000-8000-00000000a001'
  and rec.round = 1
  and abs(hashtext(rec.work_id::text)) % 5 = 0
  and k <= 1 + abs(hashtext(rec.work_id::text || 'k')) % 3;

end
$sample$;
