import { describe, expect, it } from 'vitest';

import { ALL_MEDIUMS, isMedium, mediumFor, mediumLabel, MEDIUMS_BY_TYPE } from './medium';

describe('medium', () => {
  it('DB check 와 같은 6가지 (마이그레이션 records_medium_check)', () => {
    expect(ALL_MEDIUMS).toEqual(['theater', 'ott', 'tv', 'paper', 'ebook', 'audio']);
  });
  it('영화 · 책 방식은 겹치지 않음', () => {
    expect(MEDIUMS_BY_TYPE.movie.some((m) => MEDIUMS_BY_TYPE.book.includes(m))).toBe(false);
  });
  it('종류에 맞지 않는 값·모르는 값은 null', () => {
    expect(mediumFor('movie', 'theater')).toBe('theater');
    expect(mediumFor('movie', 'paper')).toBeNull();
    expect(mediumFor('book', 'vinyl')).toBeNull();
    expect(mediumFor('book', null)).toBeNull();
    expect(isMedium('ebook')).toBe(true);
    expect(mediumLabel('audio')).toBe('오디오북');
    expect(mediumLabel('x')).toBeNull();
  });
});
