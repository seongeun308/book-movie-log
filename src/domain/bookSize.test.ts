import { describe, expect, it } from 'vitest';

import { estimateThicknessMm, extentBackfill, parseBookSize } from './bookSize';

describe('책 크기', () => {
  it.each([
    ['23 cm', 230, null],
    ['22.5cm', 225, null],
    ['152*225mm', 225, 152],
    ['225 x 152 mm', 225, 152],
    ['148*210', 210, 148], // 국립중앙도서관 BOOK_SIZE — 단위 없음(mm)
    ['15*22cm', 220, 150],
    ['1*2', null, null], // 말이 안 되는 크기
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

describe('저장된 판본의 쪽수·판형 채우기', () => {
  const empty = { page_count: null, height_mm: null, width_mm: null, thickness_mm: null };

  it('빈 값만 채우고 두께는 쪽수로 추정', () => {
    expect(extentBackfill(empty, { pageCount: 328, heightMm: 225, widthMm: 152 })).toEqual({
      page_count: 328,
      height_mm: 225,
      width_mm: 152,
      thickness_mm: estimateThicknessMm(328),
    });
  });

  it('이미 있는 값은 덮어쓰지 않음', () => {
    const saved = { page_count: 300, height_mm: 210, width_mm: null, thickness_mm: null };
    expect(extentBackfill(saved, { pageCount: 328, heightMm: 225, widthMm: 152 })).toEqual({
      width_mm: 152,
      thickness_mm: estimateThicknessMm(300),
    });
  });

  it('찾은 게 없으면 null — 업데이트하지 않음', () => {
    expect(extentBackfill(empty, { pageCount: null, heightMm: null, widthMm: null })).toBeNull();
    const full = { page_count: 300, height_mm: 210, width_mm: 148, thickness_mm: 17 };
    expect(extentBackfill(full, { pageCount: 328, heightMm: 225, widthMm: 152 })).toBeNull();
  });
});
