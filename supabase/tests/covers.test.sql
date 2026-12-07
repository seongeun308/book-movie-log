-- pgTAP: `npx supabase test db`
-- 표지 바꾸기 — 오버라이드 경로 제약, 책등 색 모양, 다른 사용자 격리, covers 버킷 본인 폴더만
begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000002', 'movie', 'tmdb', '838209', '파묘');

select is(
  (select public from storage.buckets where id = 'covers'), false, 'covers 버킷은 비공개'
);

-- 사용자 A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.user_cover_overrides (work_id, tmdb_poster_path)
    values ('aaaaaaaa-0000-0000-0000-000000000002', '/abc123.jpg')$$,
  '본인 TMDB 포스터 오버라이드 저장'
);

select throws_ok(
  $$update public.user_cover_overrides set tmdb_poster_path = 'https://evil.example/x.jpg'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '23514', null, 'TMDB 포스터 경로는 "/파일명.jpg" 모양만'
);

select throws_ok(
  $$update public.user_cover_overrides
    set cover_image_path = '22222222-2222-2222-2222-222222222222/x.jpg'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '23514', null, '사진 경로는 본인 폴더만'
);

-- 책등 색 (11 책장): "#RRGGBB" 만 (domain/shelf.ts isSpineColor)
select lives_ok(
  $$update public.user_cover_overrides set spine_color = '#1F2A44'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '책등 색 저장'
);

select throws_ok(
  $$update public.user_cover_overrides set spine_color = 'red; drop table x'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '23514', null, '책등 색은 "#RRGGBB" 모양만'
);

select lives_ok(
  $$update public.user_cover_overrides set spine_color = null
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$,
  '책등 색 지우기 (null)'
);

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('covers', '11111111-1111-1111-1111-111111111111/p.jpg', '11111111-1111-1111-1111-111111111111')$$,
  '본인 폴더에 사진 올리기'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('covers', '22222222-2222-2222-2222-222222222222/p.jpg', '11111111-1111-1111-1111-111111111111')$$,
  '42501', null, '다른 사람 폴더에는 못 올림'
);

-- 사용자 B
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.user_cover_overrides), 0, '다른 사람 표지 오버라이드는 안 보임');
select is(
  (select count(*)::int from storage.objects where bucket_id = 'covers'), 0, '다른 사람 사진은 안 보임'
);

select * from finish();
rollback;
