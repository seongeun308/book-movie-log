import { router } from 'expo-router';

import type { WorkType } from '@/domain/types';
import { showActions } from '@/lib/actionSheet';
import { isWeb } from '@/lib/responsive';
import { ocrAvailability } from '@/queries/ocr';

const manual = (workId: string, recordId?: string | null) =>
  router.push({ pathname: '/quote/new', params: { workId, ...(recordId ? { recordId } : {}) } });

const scan = (workId: string, recordId?: string | null) =>
  router.push({ pathname: '/quote/scan', params: { workId, ...(recordId ? { recordId } : {}) } });

/**
 * 문장 카드 추가 — 책은 사진에서 고르기(13 · W18)가 먼저, 영화 대사는 직접 입력.
 * iOS: 13 촬영 화면으로 바로 (우측 상단 "직접 입력"). 글자 인식을 못 쓰는 기기는 직접 입력.
 * 웹: 사진(W18) / 직접 입력 중 고름.
 */
export function openNewQuote(workId: string, type: WorkType, recordId?: string | null) {
  if (type !== 'book') return manual(workId, recordId);
  if (isWeb) {
    showActions('문장 남기기', [
      { label: '사진에서 고르기', onPress: () => scan(workId, recordId) },
      { label: '직접 입력', onPress: () => manual(workId, recordId) },
    ]);
    return;
  }
  if (ocrAvailability() === 'unsupported') return manual(workId, recordId);
  scan(workId, recordId);
}
