-- 표지 바꾸기(04) — 사용자가 찍은 표지 사진 저장소 (PLANNING §4.1·§5 UserCoverOverride)
-- 비공개 버킷: 본인 폴더({user_id}/…)만 읽고 쓰기. 앱은 서명 URL 로 보여 줌.
-- 사진은 앱에서 긴 변 1200px · JPEG 로 압축해서 올림 → 1MB 제한

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "covers: read own" on storage.objects for select to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "covers: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 사진을 바꾸거나 되돌리면 이전 파일은 지움 (Storage 용량 절약)
create policy "covers: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 오버라이드 행: 사진 경로는 본인 폴더, TMDB 포스터 경로는 "/파일명.jpg" 모양만
alter table public.user_cover_overrides
  add constraint user_cover_overrides_cover_path_own
    check (cover_image_path is null or split_part(cover_image_path, '/', 1) = user_id::text),
  add constraint user_cover_overrides_tmdb_path_format
    check (tmdb_poster_path is null or tmdb_poster_path ~ '^/[A-Za-z0-9_-]+\.(jpg|png)$');
