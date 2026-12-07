import { useMutation } from '@tanstack/react-query';

import { ocrAvailability, recognizePhoto, type OcrPhoto } from '@/repositories/ocr';

export { ocrAvailability, type OcrPhoto };

/** 13 · W18 사진 글자 인식 — iOS 기기 안 Vision / 웹 Edge Function `ocr`. 결과는 캐시하지 않음 */
export function useRecognizePhoto() {
  return useMutation({ mutationFn: (photo: OcrPhoto) => recognizePhoto(photo) });
}
