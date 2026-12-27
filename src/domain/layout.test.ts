import { describe, expect, it } from 'vitest';

import { carouselSlots, balancedColumns, gridColumns, railEdges, railTarget } from './layout';

describe('gridColumns', () => {
  it('폭을 모르면 1열', () => {
    expect(gridColumns(0, 200, 16)).toBe(1);
  });

  it('최소 폭과 간격이 들어가는 만큼 열을 채움', () => {
    // n열에 필요한 폭 = n × 200 + (n - 1) × 16 → 4열 848, 5열 1064
    expect(gridColumns(1120, 200, 16)).toBe(5);
    expect(gridColumns(1063, 200, 16)).toBe(4);
    expect(gridColumns(848, 200, 16)).toBe(4);
    expect(gridColumns(847, 200, 16)).toBe(3);
  });

  it('최소 폭보다 좁아도 1열', () => {
    expect(gridColumns(150, 200, 16)).toBe(1);
  });

  it('열 수 상한', () => {
    expect(gridColumns(1120, 200, 16, 3)).toBe(3);
  });
});

describe('옆으로 넘기는 줄', () => {
  // 100px 칸 10개, 간격 10 → 내용 1090, 보이는 폭 430(4칸)
  const base = { view: 430, max: 660, stride: 110, gap: 10 };

  it('넘치지 않으면 앞뒤 버튼이 없고, 끝에서는 그쪽 버튼이 없음', () => {
    expect(railEdges(0, 430, 430)).toEqual({ prev: false, next: false });
    expect(railEdges(0, 430, 1090)).toEqual({ prev: false, next: true });
    expect(railEdges(660, 430, 1090)).toEqual({ prev: true, next: false });
    expect(railEdges(0, 0, 1090).next).toBe(false);
  });

  it('온전히 보이는 칸 수만큼 넘기고 처음 · 끝을 넘지 않음', () => {
    expect(railTarget({ ...base, x: 0, dir: 1 })).toBe(440);
    expect(railTarget({ ...base, x: 440, dir: 1 })).toBe(660);
    expect(railTarget({ ...base, x: 660, dir: -1 })).toBe(220);
    expect(railTarget({ ...base, x: 220, dir: -1 })).toBe(0);
  });

  it('칸 중간에 멈춰 있으면 칸 시작에 맞추고, 칸이 화면보다 넓어도 한 칸은 넘김', () => {
    expect(railTarget({ ...base, x: 50, dir: 1 })).toBe(440);
    expect(railTarget({ ...base, x: 50, dir: -1 })).toBe(0);
    expect(railTarget({ ...base, view: 60, x: 0, dir: 1 })).toBe(110);
  });
});

describe('balancedColumns', () => {
  const sizes = (n: number, fit: number) =>
    balancedColumns(
      Array.from({ length: n }, (_, i) => i),
      fit,
      3,
    ).map((c) => c.length);

  it('한 화면에 들어가면 폭 전체에 고르게', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => sizes(n, 3))).toEqual([
      [1],
      [1, 1],
      [1, 1, 1],
      [2, 2],
      [2, 2, 1],
      [2, 2, 2],
      [3, 2, 2],
      [3, 3, 2],
      [3, 3, 3],
    ]);
    expect(sizes(3, 1)).toEqual([3]);
    expect(sizes(0, 3)).toEqual([]);
  });

  it('넘치면 셋씩 꽉 채워 옆으로, 순서는 그대로', () => {
    expect(sizes(10, 3)).toEqual([3, 3, 3, 1]);
    expect(sizes(4, 1)).toEqual([3, 1]);
    expect(balancedColumns([1, 2, 3, 4, 5], 3, 3)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('carouselSlots', () => {
  const idx = (pos: number, n: number) => carouselSlots(pos, n).map((s) => s.index);
  it('셋 이상이면 끝에서 처음으로 돎 (음수 자리도)', () => {
    expect(idx(0, 4)).toEqual([2, 3, 0, 1, 2]);
    expect(idx(-1, 4)).toEqual([1, 2, 3, 0, 1]);
    expect(carouselSlots(5, 3).map((s) => s.pos)).toEqual([3, 4, 5, 6, 7]);
  });
  it('둘 이하는 돌지 않고 있는 것만', () => {
    expect(carouselSlots(0, 2).map((s) => [s.index, s.offset])).toEqual([
      [0, 0],
      [1, 1],
    ]);
    expect(idx(0, 1)).toEqual([0]);
    expect(idx(0, 0)).toEqual([]);
  });
});
