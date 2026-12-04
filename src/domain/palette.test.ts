import { describe, expect, it } from 'vitest';

import { extractPalette } from './palette';

function image(pixels: [number, number, number, number][]) {
  return { data: pixels.flat(), width: pixels.length, height: 1 };
}

describe('대표색', () => {
  it('많이 나온 색부터, 비슷한 색은 하나로', () => {
    const red: [number, number, number, number] = [200, 30, 30, 255];
    const nearRed: [number, number, number, number] = [205, 35, 28, 255];
    const blue: [number, number, number, number] = [20, 40, 180, 255];
    const px = [...Array(6).fill(red), ...Array(3).fill(nearRed), ...Array(4).fill(blue)];
    const p = extractPalette(image(px));
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/^#C[89A-F]/); // 빨강 계열이 먼저
    expect(p[1]).toBe('#1428B4');
  });

  it('투명 픽셀은 무시, 최대 개수 지킴', () => {
    const px: [number, number, number, number][] = [
      [0, 0, 0, 0],
      [255, 255, 255, 255],
      [0, 0, 0, 255],
      [255, 0, 0, 255],
      [0, 255, 0, 255],
      [0, 0, 255, 255],
    ];
    const p = extractPalette(image(px), 3);
    expect(p).toHaveLength(3);
    expect(p.every((c) => /^#[0-9A-F]{6}$/.test(c))).toBe(true);
  });

  it('빈 이미지', () => {
    expect(extractPalette({ data: [], width: 0, height: 0 })).toEqual([]);
  });
});
