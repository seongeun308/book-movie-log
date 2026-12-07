-- Phase 2 · 11 책장 / W5 — 사용자가 고른 책등 색 (user_cover_overrides.spine_color)
-- domain/shelf.ts isSpineColor 와 같은 모양: "#RRGGBB". 앱은 대문자로 정리해서 보냄.
alter table public.user_cover_overrides
  add constraint user_cover_overrides_spine_color_format
    check (spine_color is null or spine_color ~ '^#[0-9A-Fa-f]{6}$');
