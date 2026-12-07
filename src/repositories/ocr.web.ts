import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitWithin } from '@/domain/cover';
import type { OcrResult } from '@/domain/ocr';
import { OCR_IMAGE_MAX_SIDE, OCR_UNAVAILABLE_MESSAGE } from '@/domain/ocrQuota';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';
import type { OcrAvailability, OcrPhoto } from './ocr';

/**
 * W18 웹 — 사진을 긴 변 1,600px JPEG 로 줄여 Edge Function `ocr`(Google Cloud Vision)로 보냄.
 * 무료 한도 안에서만 (월 900건 · 사용자 하루 20건, DB reserve_ocr_call). 사진은 서버에 저장하지 않음.
 * 키 없음 · 한도 초과 · 함수 미배포는 ApiError(code) → 화면이 "직접 입력"으로 안내.
 */
export type { OcrAvailability, OcrPhoto };

/** 웹은 서버에 물어봐야 알 수 있음 — 일단 'ready', 실패하면 code 로 안내 */
export function ocrAvailability(): OcrAvailability {
  return 'ready';
}

export async function recognizePhoto(photo: OcrPhoto): Promise<OcrResult> {
  const size = fitWithin(photo.width, photo.height, OCR_IMAGE_MAX_SIDE);
  const context = ImageManipulator.manipulate(photo.uri);
  if (size.width !== photo.width || size.height !== photo.height) context.resize(size);
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new ApiError('ocr_failed', OCR_UNAVAILABLE_MESSAGE.ocr_failed);

  const { data, error } = await getSupabase().functions.invoke<OcrResult>('ocr', {
    body: { image: saved.base64.replace(/^data:[^,]+,/, '') },
  });
  if (error) {
    const e = await toApiError(error);
    // 배포 전(404) 등 알 수 없는 실패는 "쓸 수 없음"으로
    throw e.code === 'internal'
      ? new ApiError('ocr_disabled', OCR_UNAVAILABLE_MESSAGE.ocr_disabled)
      : e;
  }
  if (!data) throw new ApiError('ocr_failed', OCR_UNAVAILABLE_MESSAGE.ocr_failed);
  return data;
}
