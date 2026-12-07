import { describe, expect, it } from 'vitest';

import { COMMON_GENRES, genreColor, mapKdc, mapKobisGenres, mapTmdbGenres } from './genre';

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
    ['813.7', 'novel'], // 한국 소설
    ['843', 'novel'], // 영미 소설
    ['814.6', 'essay'], // 한국 수필
    ['816', 'essay'], // 일기·서간
    ['811.7', 'novel'], // 시 → 문학 묶음
    ['911.05', 'history'],
    ['165', 'humanities'],
    ['657.1', 'animation'],
    ['325.1', 'humanities'],
    ['512', 'etc'], // 기술과학(의학)
    ['818', 'essay'], // 르포르타주
    ['817', 'essay'], // 풍자·유머
    ['812', 'novel'], // 희곡
    ['981.1', 'essay'], // 여행기
    ['404', 'humanities'], // 교양 과학
    ['701', 'humanities'], // 언어
    ['030', 'etc'], // 총류
    ['', 'etc'],
  ])('KDC %s → %s', (kdc, expected) => {
    expect(mapKdc(kdc)).toEqual([expected]);
  });

  it('KDC 없음 → 기타', () => {
    expect(mapKdc(null)).toEqual(['etc']);
  });

  it('KOBIS 장르명', () => {
    expect(mapKobisGenres(['멜로/로맨스', '드라마'])).toEqual(['romance', 'drama']);
    expect(mapKobisGenres(['공포(호러)', '범죄'])).toEqual(['thriller']);
    expect(mapKobisGenres(['성인물(에로)'])).toEqual(['etc']);
    expect(mapKobisGenres(['다큐멘터리', '공연'])).toEqual(['humanities']);
  });
});
