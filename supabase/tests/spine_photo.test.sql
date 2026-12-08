-- pgTAP: `npx supabase test db`
-- 책등 사진 — 경로는 본인 폴더만, 다른 사용자에게 안 보임, 지우기(null)
begin;
select plan(5);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

insert into public.works (id, type, source, source_id, title)
values ('aaaaaaaa-0000-0000-0000-000000000003', 'book', 'aladin', '9788900000001', '책등 사진 책');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.user_cover_overrides (work_id, spine_image_path)
    values ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111/s.jpg')$$,
  '본인 폴더 책등 사진 저장'
);

select throws_ok(
  $$update public.user_cover_overrides
    set spine_image_path = '22222222-2222-2222-2222-222222222222/s.jpg'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
  '23514', null, '책등 사진 경로는 본인 폴더만'
);

select throws_ok(
  $$update public.user_cover_overrides set spine_image_path = 's.jpg'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
  '23514', null, '폴더 없는 경로는 안 됨'
);

select lives_ok(
  $$update public.user_cover_overrides set spine_image_path = null, spine_color = '#1F2A44'
    where work_id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
  '사진 지우고 색으로 되돌리기'
);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select count(*)::int from public.user_cover_overrides), 0, '다른 사람 책등 사진은 안 보임');

select * from finish();
rollback;
