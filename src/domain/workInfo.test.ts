import { describe, expect, it } from 'vitest';

import { needsInfoRefresh, parseCast, pickCast, pickOverview } from './workInfo';

describe('needsInfoRefresh', () => {
  it('외부 출처이고 아직 받은 적 없을 때만', () => {
    expect(needsInfoRefresh({ source: 'tmdb', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'kakao', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'kobis', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'tmdb', infoFetchedAt: '2026-12-08T00:00:00Z' })).toBe(false);
    expect(needsInfoRefresh({ source: 'manual', infoFetchedAt: null })).toBe(false);
    expect(needsInfoRefresh({ source: 'aladin', infoFetchedAt: null })).toBe(false);
  });
});

describe('pickCast', () => {
  it('출연 순서대로 limit 명, 중복·빈 이름 제외, 빈 배역은 null', () => {
    const cast = [
      { name: '최우식', character: '기우', order: 2 },
      { name: '송강호', character: '기택', order: 0 },
      { name: '', character: 'x', order: 1 },
      { name: '이선균', character: ' ', order: 3 },
      { name: '송강호', character: '다른 배역', order: 4 },
      { name: '조여정', character: '연교', order: 5 },
    ];
    expect(pickCast(cast, 3)).toEqual([
      { name: '송강호', character: '기택' },
      { name: '최우식', character: '기우' },
      { name: '이선균', character: null },
    ]);
  });

  it('order 가 없으면 들어온 순서 (KOBIS)', () => {
    expect(pickCast([{ name: 'A', character: '갑' }, { name: 'B' }])).toEqual([
      { name: 'A', character: '갑' },
      { name: 'B', character: null },
    ]);
  });
});

describe('parseCast', () => {
  it('배열이 아니거나 이름 없는 항목은 버림', () => {
    expect(parseCast(null)).toEqual([]);
    expect(parseCast({ name: 'x' })).toEqual([]);
    expect(
      parseCast([{ name: 'A', character: '갑' }, { character: 'b' }, { name: 'C', character: 3 }]),
    ).toEqual([
      { name: 'A', character: '갑' },
      { name: 'C', character: null },
    ]);
  });
});

describe('pickOverview', () => {
  it('처음으로 내용 있는 것 (한국어 → 영어)', () => {
    expect(pickOverview('', '  ', 'English')).toBe('English');
    expect(pickOverview(' 한국어 ', 'English')).toBe('한국어');
    expect(pickOverview(null, undefined)).toBeNull();
  });
});
