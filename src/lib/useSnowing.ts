import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { isSnowSeason } from '@/domain/season';

import { today } from './date';

/** 지금 눈이 내리는지 — 웹 · 연말(12/15~12/31) · 동작 줄이기를 켜지 않았을 때만 */
export function useSnowing(): boolean {
  const reduced = useReducedMotion();
  return Platform.OS === 'web' && !reduced && isSnowSeason(today());
}
