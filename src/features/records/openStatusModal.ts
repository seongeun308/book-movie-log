import { router } from 'expo-router';

import type { WorkType } from '@/domain/types';

/** 웹: 회차 상태·날짜 바꾸기 → W11 모달 (iOS 08 행 밀기 · 04 상세와 같은 주소·파라미터) */
export function openStatusModal(r: {
  workId: string;
  type: WorkType;
  title: string;
  recordId: string;
}) {
  router.push({
    pathname: '/sheets/status',
    params: {
      workId: r.workId,
      type: r.type,
      title: r.title,
      mode: 'change',
      recordId: r.recordId,
    },
  });
}

/** 웹: 새 회차 → W12 모달 */
export function openNewRoundModal(workId: string) {
  router.push({ pathname: '/sheets/new-round', params: { workId } });
}
