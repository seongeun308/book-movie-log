import { describe, expect, it } from 'vitest';

import { headingSaysAll, libraryGroups, libraryRows } from './library';

const w = (id: string, statusDate: string | null) => ({ id, statusDate });

describe('libraryGroups', () => {
  it('정렬된 순서대로 연도별로 묶고 날짜 없음은 따로', () => {
    const g = libraryGroups(
      [w('a', '2026-03-01'), w('b', '2026-01-02'), w('c', '2025-12-31'), w('d', null)],
      true,
    );
    expect(g.map((x) => [x.key, x.label, x.items.map((i) => i.id)])).toEqual([
      ['2026', '2026년', ['a', 'b']],
      ['2025', '2025년', ['c']],
      ['none', '날짜 없음', ['d']],
    ]);
  });

  it('묶지 않으면 머리 없는 한 묶음, 비면 없음', () => {
    expect(libraryGroups([w('a', '2026-01-01')], false)).toEqual([
      { key: 'all', label: '', items: [w('a', '2026-01-01')] },
    ]);
    expect(libraryGroups([], true)).toEqual([]);
    expect(libraryGroups([], false)).toEqual([]);
  });
});

describe('libraryRows', () => {
  it('머리 + 열 수만큼 나눈 줄', () => {
    const groups = libraryGroups(
      [w('a', '2026-01-01'), w('b', '2026-01-01'), w('c', '2026-01-01'), w('d', '2025-01-01')],
      true,
    );
    const rows = libraryRows(groups, 2);
    expect(
      rows.map((r) =>
        r.kind === 'head' ? `H${r.label}:${r.count}` : r.items.map((i) => i.id).join(''),
      ),
    ).toEqual(['H2026년:3', 'ab', 'c', 'H2025년:1', 'd']);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
  });

  it('라벨 없는 묶음은 머리 없이, 열 수는 최소 1', () => {
    const rows = libraryRows(libraryGroups([w('a', null), w('b', null)], false), 0);
    expect(rows.map((r) => r.kind)).toEqual(['cells', 'cells']);
  });
});

describe('headingSaysAll', () => {
  const [head, cells] = [{ kind: 'head' }, { kind: 'cells' }];
  it('묶음 하나를 다 보였을 때만 끝 개수를 생략', () => {
    expect(headingSaysAll([head, cells], true)).toBe(true);
    expect(headingSaysAll([{ kind: 'plaque' }, { kind: 'shelf' }], true)).toBe(true);
    expect(headingSaysAll([head, cells], false)).toBe(false);
    expect(headingSaysAll([head, cells, head, cells], true)).toBe(false);
    expect(headingSaysAll([cells], true)).toBe(false);
  });
});
