/**
 * 바코드 → ISBN13 — PLANNING §4.2 "책 뒷면 ISBN 바코드 스캔으로 바로 검색" / SCREENS 03.
 * 책 뒷면 바코드는 EAN-13 (978/979 로 시작). 부가기호(EAN-5)나 다른 상품 바코드는 거름.
 */
import { isValidIsbn13 } from './edition';

export type BarcodeRead = { data: string; type?: string };

/**
 * 책 ISBN 바코드면 ISBN13, 아니면 null.
 * 종류 이름은 플랫폼마다 달라('ean13' · 'org.gs1.EAN-13' …) 보지 않고 숫자 모양으로만 판단
 */
export function isbnFromBarcode({ data }: BarcodeRead): string | null {
  const digits = data.replace(/\D/g, '');
  if (!/^97[89]\d{10}$/.test(digits)) return null;
  return isValidIsbn13(digits) ? digits : null;
}

export type BarcodeReject = 'not_book' | 'invalid';

/** ISBN 이 아닌 바코드를 읽었을 때 안내 — 978/979 가 아니면 다른 상품, 맞는데 검증 실패면 잘못 읽음 */
export function barcodeRejectReason({ data }: BarcodeRead): BarcodeReject {
  const digits = data.replace(/\D/g, '');
  return /^97[89]/.test(digits) && digits.length === 13 ? 'invalid' : 'not_book';
}

export const BARCODE_REJECT_MESSAGE: Record<BarcodeReject, string> = {
  not_book: '책 바코드가 아니에요. 뒷면의 978·979로 시작하는 바코드를 비춰 주세요.',
  invalid: '바코드를 정확히 읽지 못했어요. 조금 더 가까이 비춰 주세요.',
};
