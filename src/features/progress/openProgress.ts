import { router } from 'expo-router';

/** 현재 페이지 입력 (iOS 시트, 웹 가운데 모달) — 02 진행률 탭 · 04 내 기록 */
export const openProgress = (workId: string, recordId: string) =>
  router.push({ pathname: '/sheets/progress', params: { workId, recordId } });
