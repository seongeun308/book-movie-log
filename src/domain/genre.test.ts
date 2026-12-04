import { describe, expect, it } from 'vitest';

import { COMMON_GENRES, genreColor, mapAladinCategory, mapTmdbGenres } from './genre';

describe('공통 장르', () => {
  it('12개, 모두 색이 있음', () => {
    expect(COMMON_GENRES).toHaveLength(12);
    for (const g of COMMON_GENRES) {
      expect(genreColor(g.id)).toMatch(/^#[0-9A-F]{6}$/i);
      expect(genreColor(g.id, 'dark')).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('다크에서는 스릴러·미스터리·기타만 다른 색', () => {
    const changed = COMMON_GENRES.filter((g) => genreColor(g.id) !== genreColor(g.id, 'dark'));
    expect(changed.map((g) => g.id).sort()).toEqual(['etc', 'mystery', 'thriller']);
  });

  it('TMDB 장르 매핑, 중복 제거', () => {
    expect(mapTmdbGenres([28, 12, 878])).toEqual(['action', 'sf']);
    expect(mapTmdbGenres([])).toEqual(['etc']);
    expect(mapTmdbGenres([99999])).toEqual(['etc']);
    expect(mapTmdbGenres([10402, 18])).toEqual(['drama']);
  });

  it.each([
    ['국내도서>소설/시/희곡>추리/미스터리소설>한국 추리/미스터리소설', 'mystery'],
    ['국내도서>소설/시/희곡>과학소설(SF)>외국 과학소설', 'sf'],
    ['국내도서>소설/시/희곡>독일소설', 'novel'],
    ['국내도서>에세이>한국에세이', 'essay'],
    ['국내도서>인문학>서양철학', 'humanities'],
    ['국내도서>역사>한국사 일반', 'history'],
    ['국내도서>만화>그래픽노블', 'animation'],
    ['국내도서>경제경영>마케팅', 'etc'],
  ])('알라딘 %s → %s', (cat, expected) => {
    expect(mapAladinCategory(cat)).toEqual([expected]);
  });
});
