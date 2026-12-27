import { describe, expect, it } from 'vitest';

import { columnChunks, gridColumns, railEdges, railTarget } from './layout';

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

describe('columnChunks', () => {
  it('세로로 rows 개씩, 마지막 열은 남은 만큼', () => {
    expect(columnChunks([1, 2, 3, 4], 3)).toEqual([[1, 2, 3], [4]]);
    expect(columnChunks([], 3)).toEqual([]);
  });
});
