import { describe, expect, it } from 'vitest';

import { normalizeNickname, sinceLabel, summarizeMy } from './my';

const day = (iso: string) => iso.slice(0, 10);

describe('summarizeMy', () => {
  it('작품 수·리뷰·문장 수를 더하고 가장 이른 등록일', () => {
    const items = [
      {
        type: 'movie' as const,
        reviewCount: 2,
        quoteCount: 1,
        firstRecordedAt: '2026-12-04T10:00:00Z',
      },
      {
        type: 'book' as const,
        reviewCount: 0,
        quoteCount: 3,
        firstRecordedAt: '2026-11-30T23:00:00Z',
      },
      {
        type: 'movie' as const,
        reviewCount: 1,
        quoteCount: 0,
        firstRecordedAt: '2026-12-01T00:00:00Z',
      },
    ];
    expect(summarizeMy(items, day)).toEqual({
      movies: 2,
      books: 1,
      reviews: 3,
      quotes: 4,
      since: '2026-11-30',
    });
  });

  it('기록이 없으면 0 과 null', () => {
    expect(summarizeMy([], day)).toEqual({
      movies: 0,
      books: 0,
      reviews: 0,
      quotes: 0,
      since: null,
    });
  });
});

describe('sinceLabel', () => {
  it('연·월로', () => {
    expect(sinceLabel('2026-03-09')).toBe('2026년 3월부터 기록 중');
    expect(sinceLabel(null)).toBe('아직 기록이 없어요');
  });
});

describe('normalizeNickname', () => {
  it('공백을 다듬고, 비우면 null', () => {
    expect(normalizeNickname('  성은 ')).toEqual({ ok: true, value: '성은' });
    expect(normalizeNickname('   ')).toEqual({ ok: true, value: null });
  });

  it('20자 넘으면 오류 (이모지는 한 글자)', () => {
    expect(normalizeNickname('가'.repeat(20)).ok).toBe(true);
    expect(normalizeNickname('가'.repeat(21)).ok).toBe(false);
    expect(normalizeNickname('😀'.repeat(20)).ok).toBe(true);
  });
});
