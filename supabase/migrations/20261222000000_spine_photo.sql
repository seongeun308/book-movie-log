-- Phase 2 · 11 책장 / W5 — 책등 사진 (user_cover_overrides.spine_image_path, PLANNING §4.6 P2)
-- 표지 사진과 같은 covers 버킷 · 같은 권한(본인 폴더 {user_id}/… 만 읽고 쓰고 지움 — 20261206 정책 재사용).
-- 컬럼은 초기 스키마에 이미 있음 → 경로가 본인 폴더인지만 막음 (cover_image_path 와 같은 규칙).
-- domain/spinePhoto.ts: 사진과 고른 색은 둘 중 하나 — 앱이 한쪽을 넣을 때 다른 쪽을 비움.
alter table public.user_cover_overrides
  add constraint user_cover_overrides_spine_path_own
    check (spine_image_path is null or split_part(spine_image_path, '/', 1) = user_id::text);
