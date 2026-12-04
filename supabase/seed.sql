-- 공통 장르 12개 (SCREENS §1 장르 색상 / src/theme/tokens.ts genreColors 와 같은 값)
insert into public.common_genres (id, name_ko, color, sort) values
  ('drama', '드라마', '#B88A78', 1),
  ('romance', '로맨스', '#C793A2', 2),
  ('mystery', '미스터리', '#706893', 3),
  ('thriller', '스릴러', '#5A4752', 4),
  ('sf', 'SF', '#528F99', 5),
  ('animation', '애니메이션', '#C2A667', 6),
  ('action', '액션', '#AD6963', 7),
  ('essay', '에세이', '#8BA185', 8),
  ('novel', '소설', '#7891B6', 9),
  ('humanities', '인문', '#A28B63', 10),
  ('history', '역사', '#8E7565', 11),
  ('etc', '기타', '#C9CBD0', 12)
on conflict (id) do update set name_ko = excluded.name_ko, color = excluded.color, sort = excluded.sort;

-- TMDB 장르 ID → 공통 장르 (src/domain/genre.ts TMDB_GENRE_MAP 과 같은 값, 1차본)
insert into public.genre_mappings (source, source_genre, common_genre) values
  ('tmdb', '28', 'action'), ('tmdb', '12', 'action'), ('tmdb', '37', 'action'),
  ('tmdb', '16', 'animation'),
  ('tmdb', '35', 'drama'), ('tmdb', '18', 'drama'), ('tmdb', '10751', 'drama'),
  ('tmdb', '10749', 'romance'),
  ('tmdb', '9648', 'mystery'),
  ('tmdb', '53', 'thriller'), ('tmdb', '80', 'thriller'), ('tmdb', '27', 'thriller'),
  ('tmdb', '878', 'sf'), ('tmdb', '14', 'sf'),
  ('tmdb', '36', 'history'), ('tmdb', '10752', 'history'),
  ('tmdb', '99', 'humanities'),
  ('tmdb', '10402', 'etc'), ('tmdb', '10770', 'etc')
on conflict (source, source_genre) do update set common_genre = excluded.common_genre;
