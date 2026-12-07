// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 웹 글자 인식(W18) 사용량 상한 — IMPLEMENTATION §1 #8 · 결정(2026-12-08):
 * Google Cloud Vision 무료 한도(월 1,000건) 안에서만 씀.
 * DB 함수 public.reserve_ocr_call 이 같은 규칙으로 실제 판단(원자적 카운트) — 한쪽을 바꾸면 다른 쪽도.
 * Edge Function 이 같이 씀 → 이 파일은 다른 domain 파일을 import 하지 않음 (`npm run sync:edge`).
 */

/** 서비스 전체 월 상한 — 무료 1,000건 중 100건은 여유(재시도·시간대 차이) */
export const OCR_MONTHLY_CAP = 900;
/** 사용자 한 명의 하루 상한 — 한 계정이 월 한도를 다 쓰지 않게 */
export const OCR_DAILY_PER_USER = 20;

/** Edge Function 이 받는 사진 크기 상한 (base64 풀기 전 바이트) — 앱이 긴 변 1,600px JPEG 로 줄여 보냄 */
export const OCR_MAX_IMAGE_BYTES = 4 * 1024 * 1024;
/** 앱이 사진을 줄일 때 긴 변 (px) */
export const OCR_IMAGE_MAX_SIDE = 1600;

export type OcrQuotaCode = 'ok' | 'month_full' | 'day_full';

/** 이번 달 전체 사용량 · 오늘 내 사용량 → 한 건 더 써도 되는지 */
export function ocrQuotaDecision(monthCount: number, userDayCount: number): OcrQuotaCode {
  if (monthCount >= OCR_MONTHLY_CAP) return 'month_full';
  if (userDayCount >= OCR_DAILY_PER_USER) return 'day_full';
  return 'ok';
}

/** 글자 인식을 못 할 때 Edge Function 이 돌려주는 code — 화면은 "직접 입력"으로 안내 */
export type OcrUnavailableCode = 'month_full' | 'day_full' | 'ocr_disabled' | 'ocr_failed';

export const OCR_UNAVAILABLE_MESSAGE: Record<OcrUnavailableCode, string> = {
  month_full:
    '이번 달 사진 글자 인식을 모두 썼어요. 다음 달 초에 다시 열려요. 지금은 직접 입력해 주세요.',
  day_full: `사진 글자 인식은 하루 ${OCR_DAILY_PER_USER}번까지예요. 내일 다시 쓰거나 직접 입력해 주세요.`,
  ocr_disabled: '웹에서는 아직 사진 글자 인식을 쓸 수 없어요. 직접 입력해 주세요.',
  ocr_failed: '사진에서 글자를 읽지 못했어요. 다른 사진을 올리거나 직접 입력해 주세요.',
};

export function isOcrUnavailableCode(code: string): code is OcrUnavailableCode {
  return code in OCR_UNAVAILABLE_MESSAGE;
}
