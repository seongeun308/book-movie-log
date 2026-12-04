import { describe, expect, it } from 'vitest';

import { estimateThicknessMm, parseBookSize } from './bookSize';

describe('책 크기', () => {
  it.each([
    ['23 cm', 230, null],
    ['22.5cm', 225, null],
    ['152*225mm', 225, 152],
    ['225 x 152 mm', 225, 152],
    ['', null, null],
    ['삽화', null, null],
    ['2 cm', null, null], // 말이 안 되는 크기
  ])('%s → 세로 %s', (raw, h, w) => {
    expect(parseBookSize(raw)).toEqual({ heightMm: h, widthMm: w });
  });

  it('두께 추정', () => {
    expect(estimateThicknessMm(300)).toBe(17);
    expect(estimateThicknessMm(20)).toBe(3);
    expect(estimateThicknessMm(null)).toBeNull();
  });
});
