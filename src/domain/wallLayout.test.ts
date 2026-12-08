import { describe, expect, it } from 'vitest';

import { FRAME_BORDER } from './decor';
import { cellWidth, frameSize, takeWall, WALL_PAGE, wallRows } from './posterWall';
import {
  bandGrid,
  bandHeight,
  BIG_FRAME_MIN_RATING,
  hashId,
  isBigFrame,
  packWall,
  placeWallBand,
  salonDraw,
  SALON_SCALE,
  type BandMetrics,
} from './wallLayout';

type M = { workId: string; rating: number | null; statusDate: string | null };
const m = (workId: string, rating: number | null = null, statusDate: string | null = null): M => ({
  workId,
  rating,
  statusDate,
});
const ids = (n: number, prefix = 'm') => Array.from({ length: n }, (_, i) => m(`${prefix}${i}`));
const bigIf = (set: string[]) => (it: M) => set.includes(it.workId);

describe('큰 액자 기준', () => {
  it('대표 평점 4.5 이상만 (0.5 단위의 위 두 단계)', () => {
    expect(BIG_FRAME_MIN_RATING).toBe(4.5);
    expect(isBigFrame({ rating: 5 })).toBe(true);
    expect(isBigFrame({ rating: 4.5 })).toBe(true);
    expect(isBigFrame({ rating: 4 })).toBe(false);
    expect(isBigFrame({ rating: null })).toBe(false);
  });
});

describe('packWall — 칸 배치', () => {
  it('큰 액자가 없으면 지금까지처럼 columns 칸씩 한 줄 띠', () => {
    const bands = packWall(ids(7), 3);
    expect(bands.map((b) => b.units)).toEqual([1, 1, 1]);
    expect(bands.map((b) => b.slots.map((s) => s.item.workId))).toEqual([
      ['m0', 'm1', 'm2'],
      ['m3', 'm4', 'm5'],
      ['m6'],
    ]);
    expect(bands[1].slots.map((s) => [s.col, s.row, s.span])).toEqual([
      [0, 0, 1],
      [1, 0, 1],
      [2, 0, 1],
    ]);
  });

  it('큰 액자는 2×2 칸, 옆 빈칸은 뒤 작품이 채워 두 줄 띠가 됨', () => {
    // 3열: m0(큰) m1 / (큰) m2 / m3 m4 m5
    const bands = packWall(ids(6), 3, bigIf(['m0']));
    expect(bands.map((b) => b.units)).toEqual([2, 1]);
    expect(bands[0].slots.map((s) => [s.item.workId, s.col, s.row, s.span])).toEqual([
      ['m0', 0, 0, 2],
      ['m1', 2, 0, 1],
      ['m2', 2, 1, 1],
    ]);
    expect(bands[1].slots.map((s) => s.item.workId)).toEqual(['m3', 'm4', 'm5']);
  });

  it('줄 끝에 안 들어가는 큰 액자는 다음 줄로, 남은 칸은 뒤 작품이', () => {
    // 3열: m0 m1 [ ] / m2(큰)… → m3 이 첫 줄 빈칸을 채움
    const bands = packWall(ids(5), 3, bigIf(['m2']));
    const all = bands.flatMap((b) => b.slots);
    expect(all.find((s) => s.item.workId === 'm3')).toMatchObject({ col: 2, row: 0 });
    // 첫 줄과 큰 액자 줄은 이어져 있지 않음 → 띠가 나뉨
    expect(bands[0].units).toBe(1);
    expect(bands[1].units).toBe(2);
  });

  it('1열이면 큰 액자 없음, 2열이면 큰 액자가 한 띠를 다 씀', () => {
    expect(packWall(ids(3), 1, () => true).every((b) => b.units === 1)).toBe(true);
    const two = packWall(ids(3), 2, bigIf(['m1']));
    expect(two.map((b) => [b.units, b.slots.map((s) => s.item.workId)])).toEqual([
      [1, ['m0', 'm2']],
      [2, ['m1']],
    ]);
  });

  it('모든 작품이 한 번씩, 칸이 겹치지 않고 폭을 넘지 않음', () => {
    const items = ids(40);
    const big = (it: M) => hashId(it.workId) % 3 === 0;
    for (const cols of [2, 3, 4, 6]) {
      const bands = packWall(items, cols, big);
      const seen = bands.flatMap((b) => b.slots.map((s) => s.item.workId));
      expect(new Set(seen).size).toBe(items.length);
      for (const b of bands) {
        const cells = new Set<string>();
        for (const s of b.slots) {
          expect(s.col + s.span).toBeLessThanOrEqual(cols);
          expect(s.row + s.span).toBeLessThanOrEqual(b.units);
          for (let r = 0; r < s.span; r += 1)
            for (let c = 0; c < s.span; c += 1) {
              const k = `${s.row + r}:${s.col + c}`;
              expect(cells.has(k)).toBe(false);
              cells.add(k);
            }
        }
      }
    }
  });

  it('같은 입력 → 같은 배치', () => {
    const items = ids(30);
    const big = (it: M) => hashId(it.workId) % 4 === 0;
    expect(packWall(items, 4, big)).toEqual(packWall(items, 4, big));
  });
});

describe('wallRows — 큰 액자 켜기', () => {
  it('끄면 평점과 상관없이 한 줄 띠, 켜면 4.5 이상이 큰 액자', () => {
    const items = [m('a', 5), m('b', 3), m('c', 4.5), m('d'), m('e'), m('f')];
    const off = wallRows(items, 'title', 3);
    expect(off.every((r) => r.kind === 'cells' && r.units === 1)).toBe(true);
    const on = wallRows(items, 'title', 3, { bigFrames: true });
    const bigOnes = on.flatMap((r) =>
      r.kind === 'cells' ? r.slots.filter((s) => s.span === 2).map((s) => s.item.workId) : [],
    );
    expect(bigOnes).toEqual(['a', 'c']);
  });

  it('연도 명패는 그대로, 묶음마다 따로 배치', () => {
    const items = [m('a', 5, '2026-01-01'), m('b', null, '2026-01-02'), m('c', 5, '2025-01-01')];
    const rows = wallRows(items, 'date', 3, { bigFrames: true });
    expect(rows.map((r) => (r.kind === 'head' ? r.label : r.items.map((i) => i.workId)))).toEqual([
      '2026년',
      ['a', 'b'],
      '2025년',
      ['c'],
    ]);
  });

  it('무한 스크롤은 띠 단위 — 큰 액자가 있어도 18편 언저리에서 끊고 모두 보임', () => {
    const items = Array.from({ length: 60 }, (_, i) => m(`m${i}`, i % 5 === 0 ? 5 : 3));
    const rows = wallRows(items, 'title', 3, { bigFrames: true });
    const first = takeWall(rows, WALL_PAGE);
    expect(first.shown).toBeGreaterThanOrEqual(WALL_PAGE);
    expect(first.shown).toBeLessThan(WALL_PAGE + 6);
    expect(takeWall(rows, 1000).shown).toBe(60);
  });
});

describe('placeWallBand — px 배치', () => {
  const border = FRAME_BORDER.white;
  const metrics = (width: number, layout: BandMetrics['layout'], columns = 3): BandMetrics => {
    const gap = 16;
    return { cell: cellWidth(width, columns, gap), gap, border, layout };
  };

  it('정렬 그리드는 칸에 꽉 차게 — 지금까지 줄과 같은 치수', () => {
    const [band] = packWall(ids(3), 3);
    const mm = metrics(358, 'grid');
    const { height, frames } = placeWallBand(band, mm);
    const unit = frameSize(mm.cell, border.ratio, border.min);
    expect(height).toBe(unit.height);
    expect(frames.map((f) => f.x)).toEqual([0, mm.cell + 16, (mm.cell + 16) * 2]);
    expect(frames.every((f) => f.y === 0 && f.size.width === mm.cell)).toBe(true);
  });

  it('큰 액자는 두 칸 + 간격 폭, 작은 액자 두 줄과 높이가 맞음', () => {
    const [band] = packWall(ids(3), 3, bigIf(['m0']));
    const mm = metrics(358, 'grid');
    const { height, frames } = placeWallBand(band, mm);
    const { unit, big, rowGap } = bandGrid(mm);
    expect(frames[0].big).toBe(true);
    expect(frames[0].size.width).toBe(mm.cell * 2 + 16);
    expect(rowGap).toBeGreaterThanOrEqual(16);
    // 작은 액자 두 줄 높이 == 띠 높이 ≥ 큰 액자 높이
    expect(height).toBe(unit.height * 2 + rowGap);
    expect(height).toBeGreaterThanOrEqual(big.height);
    expect(frames[2].y).toBe(unit.height + rowGap);
    expect(bandHeight(2, mm)).toBe(height);
  });

  it('살롱 — 작품마다 크기 · 위치가 섞이지만 칸 밖으로 나가지 않음', () => {
    const items = ids(24);
    const big = (it: M) => hashId(it.workId) % 5 === 0;
    for (const width of [320, 358, 700]) {
      const mm = metrics(width, 'salon');
      for (const band of packWall(items, 3, big)) {
        const { height, frames } = placeWallBand(band, mm);
        for (const f of frames) {
          expect(f.x).toBeGreaterThanOrEqual(0);
          expect(f.y).toBeGreaterThanOrEqual(0);
          expect(f.x + f.size.width).toBeLessThanOrEqual(width);
          expect(f.y + f.size.height).toBeLessThanOrEqual(height);
          if (!f.big) {
            expect(f.size.width).toBeGreaterThanOrEqual(Math.floor(mm.cell * SALON_SCALE.min) - 1);
            expect(f.size.width).toBeLessThanOrEqual(mm.cell);
          }
        }
      }
      // 크기가 실제로 섞임
      const widths = packWall(items, 3).flatMap((b) =>
        placeWallBand(b, mm).frames.map((f) => f.size.width),
      );
      expect(new Set(widths).size).toBeGreaterThan(3);
    }
  });

  it('살롱 — 같은 작품은 언제나 같은 모습, 폭이 바뀌면 비율대로', () => {
    expect(salonDraw('abc')).toEqual(salonDraw('abc'));
    expect(salonDraw('abc')).not.toEqual(salonDraw('abd'));
    for (const v of salonDraw('x')) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    const [band] = packWall(ids(3), 3);
    const ma = metrics(358, 'salon');
    const mb = metrics(716, 'salon');
    const a = placeWallBand(band, ma);
    expect(placeWallBand(band, ma)).toEqual(a);
    const b = placeWallBand(band, mb);
    const cellRatio = mb.cell / ma.cell;
    a.frames.forEach((f, i) => {
      expect(b.frames[i].size.width / f.size.width).toBeCloseTo(cellRatio, 1);
    });
  });
});
