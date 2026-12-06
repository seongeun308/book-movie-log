import { router } from 'expo-router';

import type { RecordsParams } from './RecordsScreen';

/** 기록 탭을 조건과 함께 엶 — 홈 "전체 보기"·"캘린더 보기", 09 통계 카드 */
export function openRecords(params: Omit<RecordsParams, 'k'>) {
  router.navigate({ pathname: '/records', params: { ...params, k: String(Date.now()) } });
}
