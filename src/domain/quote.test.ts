import { describe, expect, it } from 'vitest';

import {
  EMPTY_QUOTE_DRAFT,
  formatTimecode,
  groupByWork,
  masonryColumns,
  quoteCardWeight,
  normalizeTimecode,
  parsePage,
  parseTimecode,
  quoteLocation,
  quotesForRound,
  quoteTheme,
  shuffle,
  sortQuotes,
  validateQuote,
  type QuoteItem,
} from './quote';

const quote = (over: Partial<QuoteItem>): QuoteItem => ({
  id: 'q',
  workId: 'w',
  recordId: 'rec1',
  round: 1,
  text: '문장',
  page: null,
  timecode: null,
  character: null,
  memo: null,
  theme: 'paper',
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});

describe('장면 시간', () => {
  it('시:분:초 · 분:초 · 분', () => {
    expect(parseTimecode('1:23:45')).toBe(5025);
    expect(parseTimecode('83:10')).toBe(4990);
    expect(parseTimecode('5')).toBe(300);
    expect(parseTimecode('1:60:00')).toBeNull();
    expect(parseTimecode('12:75')).toBeNull();
    expect(parseTimecode('1:2:3:4')).toBeNull();
    expect(parseTimecode('ab')).toBeNull();
  });

  it('모양 맞추기 — 빈 값 null, 틀린 값 undefined', () => {
    expect(formatTimecode(4990)).toBe('1:23:10');
    expect(formatTimecode(590)).toBe('9:50');
    expect(normalizeTimecode('83:10')).toBe('1:23:10');
    expect(normalizeTimecode(' ')).toBeNull();
    expect(normalizeTimecode('1:99')).toBeUndefined();
  });

  it('페이지', () => {
    expect(parsePage('123')).toBe(123);
    expect(parsePage('')).toBeNull();
    expect(parsePage('0')).toBeUndefined();
    expect(parsePage('12쪽')).toBeUndefined();
  });
});

describe('문장 카드 입력 (13 직접 입력)', () => {
  it('본문 필수, 책은 페이지만 · 영화는 장면 시간·인물만 저장', () => {
    expect(validateQuote('book', EMPTY_QUOTE_DRAFT)).toEqual({
      ok: false,
      error: '문장을 적어 주세요.',
    });
    expect(
      validateQuote('book', {
        ...EMPTY_QUOTE_DRAFT,
        text: ' 문장 ',
        page: '42',
        character: '무시',
      }),
    ).toEqual({
      ok: true,
      value: {
        text: '문장',
        page: 42,
        timecode: null,
        character: null,
        memo: null,
        theme: 'paper',
      },
    });
    expect(
      validateQuote('movie', {
        ...EMPTY_QUOTE_DRAFT,
        text: '대사',
        page: '42',
        timecode: '83:10',
        character: ' 화림 ',
        memo: '좋아서',
      }),
    ).toEqual({
      ok: true,
      value: {
        text: '대사',
        page: null,
        timecode: '1:23:10',
        character: '화림',
        memo: '좋아서',
        theme: 'paper',
      },
    });
    expect(
      validateQuote('movie', { ...EMPTY_QUOTE_DRAFT, text: '대사', timecode: '1:99' }).ok,
    ).toBe(false);
  });

  it('스타일 값이 이상하면 기본(종이)', () => {
    expect(quoteTheme({ theme: 'night' })).toBe('night');
    expect(quoteTheme({ theme: 'neon' })).toBe('paper');
    expect(quoteTheme(null)).toBe('paper');
  });

  it('위치 표시', () => {
    expect(quoteLocation('book', { page: 12, timecode: null, character: null })).toBe('p. 12');
    expect(quoteLocation('movie', { page: null, timecode: '1:02:03', character: '화림' })).toBe(
      '1:02:03 · 화림',
    );
    expect(quoteLocation('movie', { page: null, timecode: null, character: null })).toBeNull();
  });
});

describe('문장 카드 목록', () => {
  const a = quote({ id: 'a', page: 30, round: 2, createdAt: '2026-12-01T00:00:00Z' });
  const b = quote({
    id: 'b',
    page: 10,
    round: 1,
    createdAt: '2026-12-03T00:00:00Z',
    recordId: 'rec2',
  });
  const c = quote({ id: 'c', page: null, round: null, createdAt: '2026-12-02T00:00:00Z' });

  it('정렬 — 위치·회차 없는 카드는 뒤로', () => {
    const ids = (s: Parameters<typeof sortQuotes>[1]) => sortQuotes([a, b, c], s).map((q) => q.id);
    expect(ids('latest')).toEqual(['b', 'c', 'a']);
    expect(ids('oldest')).toEqual(['a', 'c', 'b']);
    expect(ids('position')).toEqual(['b', 'a', 'c']);
    expect(ids('round')).toEqual(['b', 'a', 'c']);
  });

  it('영화는 장면 시간 순', () => {
    const x = quote({ id: 'x', timecode: '1:00:00' });
    const y = quote({ id: 'y', timecode: '9:00' });
    expect(sortQuotes([x, y], 'position').map((q) => q.id)).toEqual(['y', 'x']);
  });

  it('선택 회차 카드만', () => {
    expect(quotesForRound([a, b, c], 'rec1').map((q) => q.id)).toEqual(['c', 'a']);
  });

  it('작품별 묶음 — 가장 최근 카드가 있는 작품부터', () => {
    const w2 = quote({ id: 'w2', workId: 'w2', createdAt: '2026-12-05T00:00:00Z' });
    expect(groupByWork([a, b, w2]).map((g) => [g.workId, g.items.map((q) => q.id)])).toEqual([
      ['w2', ['w2']],
      ['w', ['b', 'a']],
    ]);
  });

  it('섞기 — 모든 카드가 그대로 남음', () => {
    let seed = 0.42;
    const rnd = () => (seed = (seed * 9301 + 0.49297) % 1);
    const out = shuffle([1, 2, 3, 4, 5], rnd);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('W15 엇갈림 그리드', () => {
  it('가장 낮은 열에 차례로 넣음 (같으면 왼쪽)', () => {
    const w: Record<string, number> = { a: 5, b: 2, c: 2, d: 1, e: 4 };
    const cols = masonryColumns(['a', 'b', 'c', 'd', 'e'], 3, (x) => w[x]!);
    // a→0(5) b→1(2) c→2(2) d→1(3) e→2(6)
    expect(cols).toEqual([['a'], ['b', 'd'], ['c', 'e']]);
  });

  it('1열이면 그대로, 열 수는 1 이상', () => {
    expect(masonryColumns([1, 2, 3], 1, () => 1)).toEqual([[1, 2, 3]]);
    expect(masonryColumns([1, 2], 0, () => 1)).toEqual([[1, 2]]);
  });

  it('긴 문장·메모가 있으면 높이 어림값이 큼', () => {
    const short = quoteCardWeight({ text: '짧은 문장', memo: null });
    const long = quoteCardWeight({ text: '가'.repeat(60), memo: null });
    const memo = quoteCardWeight({ text: '짧은 문장', memo: '메모' });
    expect(short).toBe(4);
    expect(long).toBe(7);
    expect(memo).toBeGreaterThan(short);
  });
});
