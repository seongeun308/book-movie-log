import { describe, expect, it } from 'vitest';

import { SHELF_SCALE_MOBILE, spineSize, type SpineInfo } from './shelf';
import {
  hashId,
  layerFontSize,
  MAX_PER_PILE,
  pileCapacity,
  pileRows,
  splitPiles,
  stackOffset,
  stackPiles,
  stackSummary,
  toStackBook,
  yearGroups,
} from './stack';
import type { RecordStatus } from './types';

const spine = (over: Partial<SpineInfo> = {}): SpineInfo => ({
  heightMm: null,
  thicknessMm: null,
  pageCount: null,
  editionColor: null,
  overrideColor: null,
  ...over,
});

const book = (
  id: string,
  o: {
    title?: string;
    status?: RecordStatus;
    date?: string | null;
    author?: string;
    pages?: number;
    height?: number;
  } = {},
) => ({
  workId: id,
  title: o.title ?? id,
  creators: o.author ? [o.author] : [],
  publisher: null,
  releaseDate: null,
  statusDate: o.date === undefined ? '2026-01-01' : o.date,
  status: o.status ?? ('done' as RecordStatus),
  palette: ['#112233'],
  genres: [],
  spine: spine({ pageCount: o.pages ?? 300, heightMm: o.height ?? null }),
});

describe('어긋남', () => {
  it('같은 id 는 언제나 같은 값 (랜덤 아님)', () => {
    expect(hashId('abc')).toBe(hashId('abc'));
    expect(stackOffset('0192-a', 8)).toBe(stackOffset('0192-a', 8));
  });

  it('-max ~ +max 사이 정수, 여러 값으로 퍼짐', () => {
    const values = Array.from({ length: 200 }, (_, i) => stackOffset(`work-${i}`, 6));
    for (const v of values) {
      expect(Number.isInteger(v)).toBe(true);
      expect(Math.abs(v)).toBeLessThanOrEqual(6);
    }
    expect(new Set(values).size).toBeGreaterThan(8);
  });

  it('max 가 0 이면 어긋나지 않음', () => {
    expect(stackOffset('x', 0)).toBe(0);
  });
});

describe('눕힌 책', () => {
  it('가로 길이 = 책등 높이, 층 두께 = 책등 두께, 색 = 같은 책등 색', () => {
    const it = book('a', { pages: 500, height: 257 });
    const size = spineSize(it.spine, SHELF_SCALE_MOBILE);
    const b = toStackBook(it, SHELF_SCALE_MOBILE, 6);
    expect(b.length).toBe(size.height);
    expect(b.layer).toBe(size.width);
    expect(b.color).toBe('#112233');
    expect(b.offset).toBe(stackOffset('a', 6));
  });

  it('읽는 중은 책갈피, 읽을 예정은 반투명 — 책장과 같음', () => {
    expect(toStackBook(book('a', { status: 'in_progress' }), SHELF_SCALE_MOBILE, 0).reading).toBe(
      true,
    );
    expect(toStackBook(book('a', { status: 'planned' }), SHELF_SCALE_MOBILE, 0).planned).toBe(
      true,
    );
  });

  it('제목 글자는 층 두께에 맞춰 9~14', () => {
    expect(layerFontSize(10)).toBe(9);
    expect(layerFontSize(20)).toBe(11);
    expect(layerFontSize(60)).toBe(14);
  });
});

describe('더미 나누기', () => {
  const layers = (ns: number[]) => ns.map((layer, i) => ({ id: i, layer }));

  it('최대 15권, 넘치면 새 더미', () => {
    const piles = splitPiles(layers(Array(32).fill(10)));
    expect(piles.map((p) => p.length)).toEqual([15, 15, 2]);
    expect(MAX_PER_PILE).toBe(15);
  });

  it('권수 한도를 줄일 수 있음', () => {
    expect(splitPiles(layers(Array(7).fill(10)), { maxBooks: 3 }).map((p) => p.length)).toEqual([
      3, 3, 1,
    ]);
  });

  it('높이 한도 — 간격 포함, 첫 권은 넘어도 놓음', () => {
    const piles = splitPiles(layers([30, 30, 30, 100]), { maxHeight: 62, gap: 1 });
    expect(piles.map((p) => p.map((b) => b.id))).toEqual([[0, 1], [2], [3]]);
  });

  it('빈 목록이면 더미 없음', () => {
    expect(splitPiles([])).toEqual([]);
  });

  it('화면 높이로 줄인 권수 — 1~15', () => {
    expect(pileCapacity(1000, 20)).toBe(15);
    expect(pileCapacity(200, 20)).toBe(10);
    expect(pileCapacity(10, 20)).toBe(1);
    expect(pileCapacity(204, 20, 2)).toBe(9);
  });
});

describe('연도 묶음', () => {
  it('완독 연도별 최근 먼저, 완독이 아니면 "읽는 중 · 예정"은 연도 뒤, 날짜 없음은 맨 뒤', () => {
    const groups = yearGroups([
      book('a', { date: '2025-03-01' }),
      book('b', { status: 'in_progress', date: '2026-11-01' }),
      book('c', { date: null }),
      book('d', { date: '2026-02-01' }),
      book('e', { status: 'planned', date: null }),
      book('f', { date: '2025-12-01' }),
    ]);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.workId)])).toEqual([
      ['2026', ['d']],
      ['2025', ['a', 'f']],
      ['읽는 중 · 예정', ['b', 'e']],
      ['날짜 없음', ['c']],
    ]);
  });
});

describe('더미들', () => {
  const opts = { scale: SHELF_SCALE_MOBILE, maxOffset: 6 };

  it('연도별 — 같은 연도가 여러 더미면 "2026 (1/2)", 아래 문구 "2026 · 12권"', () => {
    const items = [
      ...Array.from({ length: 17 }, (_, i) => book(`y26-${i}`, { date: '2026-05-01' })),
      ...Array.from({ length: 12 }, (_, i) => book(`y25-${i}`, { date: '2025-05-01' })),
    ];
    const piles = stackPiles(items, { ...opts, sort: 'date', byYear: true });
    expect(piles.map((p) => [p.label, p.caption, p.books.length])).toEqual([
      ['2026 (1/2)', '2026 (1/2) · 15권', 15],
      ['2026 (2/2)', '2026 (2/2) · 2권', 2],
      ['2025', '2025 · 12권', 12],
    ]);
    expect(stackSummary(piles)).toBe('더미 3개 · 29권');
  });

  it('연도별이 아니면 정렬 순서로 15권씩, 라벨 없이 "N권"', () => {
    const items = Array.from({ length: 20 }, (_, i) =>
      book(`w${i}`, { title: String.fromCharCode(0xac00 + (19 - i) * 588) }),
    );
    const piles = stackPiles(items, { ...opts, sort: 'title', byYear: false });
    expect(piles.map((p) => [p.label, p.caption])).toEqual([
      [null, '15권'],
      [null, '5권'],
    ]);
    // 첫 책(가나다 첫째)이 첫 더미 맨 위
    expect(piles[0].books[0].item.workId).toBe('w19');
  });

  it('높이·폭 — 층 간격 포함, 폭은 가장 긴 책 + 어긋남 양쪽', () => {
    const items = [book('a', { height: 188 }), book('b', { height: 257 })];
    const [p] = stackPiles(items, { ...opts, sort: 'title', byYear: false, gap: 1 });
    expect(p.height).toBe(p.books[0].layer + p.books[1].layer + 1);
    expect(p.width).toBe(Math.max(...p.books.map((b) => b.length)) + 12);
  });

  it('작가순 · 화면 높이 한도', () => {
    const items = [
      book('a', { author: '한강' }),
      book('b', { author: '김영하' }),
      book('c', { author: '박완서' }),
    ];
    const piles = stackPiles(items, {
      ...opts,
      sort: 'author',
      byYear: false,
      maxHeight: 50,
    });
    expect(piles.map((p) => p.books.map((b) => b.item.workId))).toEqual([['b', 'c'], ['a']]);
  });

  it('같은 입력이면 같은 더미 (어긋남 포함)', () => {
    const items = Array.from({ length: 9 }, (_, i) => book(`z${i}`));
    const a = stackPiles(items, { ...opts, sort: 'date', byYear: true });
    const b = stackPiles(items, { ...opts, sort: 'date', byYear: true });
    expect(a.map((p) => p.books.map((x) => x.offset))).toEqual(
      b.map((p) => p.books.map((x) => x.offset)),
    );
  });

  it('빈 목록', () => {
    expect(stackPiles([], { ...opts, sort: 'date', byYear: true })).toEqual([]);
    expect(stackSummary([])).toBe('더미 0개 · 0권');
  });
});

describe('W5 더미 줄바꿈', () => {
  const w = (ns: number[]) => ns.map((width, i) => ({ i, width }));
  it('폭이 찰 때까지 한 줄, 간격 포함', () => {
    expect(pileRows(w([200, 200, 200, 200]), 640, 20).map((r) => r.map((p) => p.i))).toEqual([
      [0, 1, 2],
      [3],
    ]);
  });
  it('너무 넓은 더미는 혼자 한 줄', () => {
    expect(pileRows(w([900, 100]), 640, 20).map((r) => r.length)).toEqual([1, 1]);
  });
});
