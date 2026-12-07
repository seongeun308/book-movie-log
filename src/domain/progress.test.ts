import { describe, expect, it } from 'vitest';

import { isbnFromBarcode, barcodeRejectReason } from './barcode';
import { isbnQuery } from './edition';
import { OCR_DAILY_PER_USER, OCR_MONTHLY_CAP, ocrQuotaDecision } from './ocrQuota';
import {
  canTrackProgress,
  CURRENT_PAGE_MAX,
  parseCurrentPage,
  progressLabel,
  readingProgress,
} from './progress';

describe('readingProgress', () => {
  it('판본 쪽수로 비율 (내림)', () => {
    expect(readingProgress(123, 320)).toEqual({
      page: 123,
      total: 320,
      ratio: 123 / 320,
      percent: 38,
    });
    expect(readingProgress(319, 320)?.percent).toBe(99);
    expect(readingProgress(320, 320)?.percent).toBe(100);
  });
  it('쪽수를 모르면 비율 없이', () => {
    expect(readingProgress(50, null)).toEqual({
      page: 50,
      total: null,
      ratio: null,
      percent: null,
    });
    expect(readingProgress(50, 0)?.total).toBeNull();
  });
  it('현재 페이지가 없으면 null', () => {
    expect(readingProgress(null, 300)).toBeNull();
    expect(readingProgress(undefined, 300)).toBeNull();
  });
  it('쪽수보다 크게 저장돼 있어도 100% 를 넘지 않음', () => {
    expect(readingProgress(400, 300)?.ratio).toBe(1);
  });
  it('글자', () => {
    expect(progressLabel(readingProgress(1234, 2000)!)).toBe('1,234 / 2,000쪽 · 61%');
    expect(progressLabel(readingProgress(12, null)!)).toBe('12쪽까지');
  });
});

describe('parseCurrentPage', () => {
  it('비우면 지우기', () => {
    expect(parseCurrentPage('  ', 300)).toEqual({ ok: true, value: null });
  });
  it('숫자 · 쉼표', () => {
    expect(parseCurrentPage('1,024', null)).toEqual({ ok: true, value: 1024 });
    expect(parseCurrentPage('0', 300)).toEqual({ ok: true, value: 0 });
  });
  it('판본 쪽수보다 크거나 숫자가 아니면 안내', () => {
    expect(parseCurrentPage('301', 300)).toEqual({ ok: false, error: '이 판본은 300쪽까지예요.' });
    expect(parseCurrentPage('12쪽', 300).ok).toBe(false);
    expect(parseCurrentPage(String(CURRENT_PAGE_MAX + 1), null).ok).toBe(false);
  });
  it('책 · 읽는 중에만', () => {
    expect(canTrackProgress('book', 'in_progress')).toBe(true);
    expect(canTrackProgress('book', 'done')).toBe(false);
    expect(canTrackProgress('movie', 'in_progress')).toBe(false);
  });
});

describe('isbnFromBarcode', () => {
  it('978/979 EAN-13 → ISBN13', () => {
    expect(isbnFromBarcode({ type: 'ean13', data: '9788937460449' })).toBe('9788937460449');
    expect(isbnFromBarcode({ type: 'org.gs1.EAN-13', data: '9791190090018' })).toBe(
      '9791190090018',
    );
  });
  it('다른 상품 · 검증 숫자 틀림 · 부가기호는 거름', () => {
    expect(isbnFromBarcode({ type: 'ean13', data: '8801234567893' })).toBeNull();
    expect(isbnFromBarcode({ type: 'ean13', data: '9788937460448' })).toBeNull();
    expect(isbnFromBarcode({ type: 'ean5', data: '03810' })).toBeNull();
  });
  it('안내 이유', () => {
    expect(barcodeRejectReason({ data: '9788937460448' })).toBe('invalid');
    expect(barcodeRejectReason({ data: '8801234567893' })).toBe('not_book');
  });
});

describe('isbnQuery', () => {
  it('ISBN13 · 하이픈 · ISBN10', () => {
    expect(isbnQuery('9788937460449')).toBe('9788937460449');
    expect(isbnQuery('978-89-374-6044-9')).toBe('9788937460449');
    expect(isbnQuery('8937460440')).toBe('9788937460449');
  });
  it('제목 · 숫자 제목은 ISBN 이 아님', () => {
    expect(isbnQuery('1984')).toBeNull();
    expect(isbnQuery('데미안')).toBeNull();
    expect(isbnQuery('9788937460448')).toBeNull();
  });
});

describe('ocrQuotaDecision', () => {
  it('월 상한 먼저, 그다음 사용자 하루 상한', () => {
    expect(ocrQuotaDecision(0, 0)).toBe('ok');
    expect(ocrQuotaDecision(OCR_MONTHLY_CAP - 1, OCR_DAILY_PER_USER - 1)).toBe('ok');
    expect(ocrQuotaDecision(OCR_MONTHLY_CAP, 0)).toBe('month_full');
    expect(ocrQuotaDecision(OCR_MONTHLY_CAP, OCR_DAILY_PER_USER)).toBe('month_full');
    expect(ocrQuotaDecision(10, OCR_DAILY_PER_USER)).toBe('day_full');
  });
  it('무료 한도(1,000) 안', () => {
    expect(OCR_MONTHLY_CAP).toBeLessThan(1000);
  });
});
