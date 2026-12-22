import { describe, expect, it } from 'vitest';

import {
  coverTarget,
  findOverride,
  fitWithin,
  isTmdbPosterPath,
  resolveCover,
  sharpCoverUrl,
  tmdbPosterUrl,
  type CoverOverride,
} from './cover';

const base: CoverOverride = {
  id: 'o1',
  workId: null,
  editionId: null,
  photoPath: null,
  photoUrl: null,
  tmdbPosterPath: null,
};

describe('TMDB 포스터 경로', () => {
  it('"/파일명.jpg" 모양만 받는다', () => {
    expect(isTmdbPosterPath('/abc_DEF-1.jpg')).toBe(true);
    expect(isTmdbPosterPath('/a.png')).toBe(true);
    expect(isTmdbPosterPath('abc.jpg')).toBe(false);
    expect(isTmdbPosterPath('/../x.jpg')).toBe(false);
    expect(isTmdbPosterPath('/a.jpg?x=1')).toBe(false);
  });

  it('크기를 붙여 URL 로 만든다', () => {
    expect(tmdbPosterUrl('/p.jpg', 'w185')).toBe('https://image.tmdb.org/t/p/w185/p.jpg');
    expect(tmdbPosterUrl('https://evil/p.jpg')).toBeNull();
  });
});

describe('sharpCoverUrl', () => {
  const kakao = (size: string) =>
    `https://search1.kakaocdn.net/thumb/${size}.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F1`;

  it('카카오 표지는 그릴 폭에 맞춰 더 큰 주소로', () => {
    expect(sharpCoverUrl(kakao('R120x174'), 104)).toBe(kakao('R120x174'));
    expect(sharpCoverUrl(kakao('R120x174'), 184)).toBe(kakao('R300x0'));
    expect(sharpCoverUrl(kakao('R120x174'), 301)).toBe(kakao('R600x0'));
  });

  it('다른 주소는 그대로', () => {
    for (const url of [
      'https://image.tmdb.org/t/p/w500/p.jpg',
      'https://www.nl.go.kr/seoji/a.jpg',
      kakao('C100x100'),
    ])
      expect(sharpCoverUrl(url, 600)).toBe(url);
  });
});

describe('coverTarget · findOverride', () => {
  it('책은 판본, 판본이 없거나 영화면 작품에 건다', () => {
    expect(coverTarget('book', 'w', 'e')).toEqual({ editionId: 'e' });
    expect(coverTarget('book', 'w', null)).toEqual({ workId: 'w' });
    expect(coverTarget('movie', 'w', 'e')).toEqual({ workId: 'w' });
  });

  it('대상에 맞는 오버라이드만 찾는다', () => {
    const list = [
      { ...base, id: 'a', editionId: 'e1' },
      { ...base, id: 'b', workId: 'w' },
    ];
    expect(findOverride(list, { editionId: 'e1' })?.id).toBe('a');
    expect(findOverride(list, { editionId: 'e2' })).toBeUndefined();
    expect(findOverride(list, { workId: 'w' })?.id).toBe('b');
  });
});

describe('resolveCover', () => {
  it('사용자 사진 → TMDB 포스터 → 판본 → 작품 순', () => {
    const photo = { ...base, photoPath: 'u/1.jpg', photoUrl: 'https://signed/1' };
    expect(resolveCover(photo, 'ed', 'wk')).toEqual({
      uri: 'https://signed/1',
      cacheKey: 'u/1.jpg',
      overridden: true,
    });
    expect(resolveCover({ ...base, tmdbPosterPath: '/p.jpg' }, null, 'wk')).toEqual({
      uri: 'https://image.tmdb.org/t/p/w500/p.jpg',
      overridden: true,
    });
    expect(resolveCover(undefined, 'ed', 'wk')).toEqual({ uri: 'ed', overridden: false });
    expect(resolveCover(undefined, null, 'wk')).toEqual({ uri: 'wk', overridden: false });
    expect(resolveCover(undefined, null, null)).toEqual({ uri: null, overridden: false });
  });

  it('서명 URL 을 못 받은 사진은 원래 표지로', () => {
    expect(resolveCover({ ...base, photoPath: 'u/1.jpg' }, 'ed', null).uri).toBe('ed');
  });
});

describe('fitWithin', () => {
  it('긴 변을 1200 이하로, 작은 사진은 그대로', () => {
    expect(fitWithin(3024, 4032)).toEqual({ width: 900, height: 1200 });
    expect(fitWithin(4000, 3000)).toEqual({ width: 1200, height: 900 });
    expect(fitWithin(600, 800)).toEqual({ width: 600, height: 800 });
  });
});
