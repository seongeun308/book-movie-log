import { router } from 'expo-router';

import type { DecorTab } from '@/domain/decor';

/** 21 서재 꾸미기 열기 — 영화 벽 / 책장 탭 (iOS 모달, 웹 가운데 모달) */
export const openDecor = (tab: DecorTab = 'wall') =>
  router.push({ pathname: '/decor', params: { tab } });
