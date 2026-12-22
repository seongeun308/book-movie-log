import { describe, expect, it } from 'vitest';

import { monthColor } from './monthColors';
import { palettes, type ColorScheme } from './tokens';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

describe('monthColor', () => {
  it.each<ColorScheme>(['light', 'dark'])('%s: 바탕 위 글자 · 채움 위 숫자 모두 4.5 이상', (s) => {
    for (const m of MONTHS) {
      const color = monthColor(m, s);
      expect(contrast(color, palettes[s].background), `${m}월`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color, palettes[s].onPick), `${m}월`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('달마다 다른 색', () => {
    expect(new Set(MONTHS.map((m) => monthColor(m, 'light'))).size).toBe(12);
    expect(new Set(MONTHS.map((m) => monthColor(m, 'dark'))).size).toBe(12);
  });
});
