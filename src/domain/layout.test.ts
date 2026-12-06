import { describe, expect, it } from 'vitest';

import { gridColumns } from './layout';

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
