import { useEffect, useSyncExternalStore } from 'react';

import type { SyncState } from '@/domain/sync';
import { LOCAL_DB_ENABLED } from '@/repositories/local/db';
import {
  getPendingWorkIds,
  getSyncState,
  requestSync,
  startSync,
  subscribeDataChanged,
  subscribeSyncState,
} from '@/repositories/local/sync';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type { SyncState } from '@/domain/sync';
export { offlineBannerText, reconnectToastText } from '@/domain/sync';

/** 기기에 로컬 DB 가 있는지 (웹은 온라인 직결이라 26 표시를 하지 않음) */
export const offlineSupported = LOCAL_DB_ENABLED;

/**
 * 26 오프라인 · 동기화 — 앱 루트에 한 번. 동기화를 시작하고, 받아 온 값이 로컬에 반영되면
 * 기기 DB 를 읽는 캐시를 새로 읽게 함. 로그인하면 바로 한 번 동기화.
 */
export function useSyncLifecycle(userId: string | undefined) {
  useEffect(() => {
    if (!LOCAL_DB_ENABLED) return;
    startSync();
    return subscribeDataChanged(() => {
      for (const key of [
        queryKeys.works.all,
        queryKeys.records.all,
        queryKeys.reviews.all,
        queryKeys.quotes.all,
        queryKeys.goals.all,
        queryKeys.favorites,
        queryKeys.profile,
        queryKeys.searchAll,
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    });
  }, []);

  useEffect(() => {
    if (LOCAL_DB_ENABLED && userId) requestSync(0);
  }, [userId]);
}

/** 동기화 상태 (온라인 · 대기 건수 · 동기화 중) */
export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribeSyncState, getSyncState, getSyncState);
}

/** 이 작품에 아직 올리지 못한 변경이 있는지 — "동기화 대기 / 저장됨" 배지 */
export function useWorkPending(workId: string | undefined): boolean {
  const state = useSyncState(); // 대기 건수가 바뀔 때 다시 그림
  return !!workId && state.pending > 0 && getPendingWorkIds().has(workId);
}
