import { requireOptionalNativeModule } from 'expo';

import { orderLines, type OcrResult } from '@/domain/ocr';

import { ApiError } from './errors';

/**
 * 13 문장 발췌 (iOS) — 기기 안 글자 인식. 로컬 네이티브 모듈 modules/text-recognition
 * (iOS Vision VNRecognizeTextRequest, 한국어). 사진은 기기 밖으로 나가지 않음.
 * Expo Go · 모듈이 없는 옛 빌드 · Android(ML Kit 준비 전)는 'unsupported' → 화면은 "직접 입력" 안내.
 * 웹(W18)은 ocr.web.ts — Edge Function `ocr`(Cloud Vision).
 */
type NativeTextRecognition = {
  supportedLanguages(): string[];
  recognizeText(uri: string, languages: string[]): Promise<OcrResult>;
};

const native = requireOptionalNativeModule<NativeTextRecognition>('TextRecognition');

const LANGUAGES = ['ko-KR', 'en-US'];

export type OcrAvailability = 'ready' | 'unsupported';

export function ocrAvailability(): OcrAvailability {
  try {
    return native?.supportedLanguages().includes('ko-KR') ? 'ready' : 'unsupported';
  } catch {
    return 'unsupported';
  }
}

export type OcrPhoto = { uri: string; width: number; height: number };

export async function recognizePhoto(photo: OcrPhoto): Promise<OcrResult> {
  if (!native) throw new ApiError('ocr_disabled', '이 기기에서는 글자 인식을 쓸 수 없어요.');
  try {
    const result = await native.recognizeText(photo.uri, LANGUAGES);
    return { ...result, lines: orderLines(result.lines) };
  } catch {
    throw new ApiError('ocr_failed', '사진에서 글자를 읽지 못했어요. 다른 사진으로 해 보세요.');
  }
}
