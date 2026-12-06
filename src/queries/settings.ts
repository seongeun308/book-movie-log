import { useMutation, useQuery } from '@tanstack/react-query';

import { DEFAULT_SETTINGS, type AppSettings } from '@/domain/settings';
import { fetchSettings, updateSettings } from '@/repositories/settings';

import { queryClient } from './client';
import { queryKeys } from './keys';

const settingsQuery = {
  queryKey: queryKeys.settings,
  queryFn: fetchSettings,
  staleTime: 5 * 60_000,
};

/** 18 설정 — 아직 못 받았으면 기본값 */
export function useSettings(): AppSettings {
  const q = useQuery(settingsQuery);
  return q.data ?? DEFAULT_SETTINGS;
}

/** 로그인 직후 미리 받아 둠 — 상태 시트가 열릴 때 기본 날짜 설정이 이미 있게 */
export function prefetchSettings() {
  return queryClient.prefetchQuery(settingsQuery);
}

/** 설정 한 항목 바꾸기 — 화면에 먼저 반영, 실패하면 되돌림 */
export function useUpdateSettings() {
  return useMutation({
    mutationFn: (patch: Partial<AppSettings>) => updateSettings(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.settings });
      const prev = queryClient.getQueryData<AppSettings>(queryKeys.settings);
      queryClient.setQueryData<AppSettings>(queryKeys.settings, {
        ...(prev ?? DEFAULT_SETTINGS),
        ...patch,
      });
      return prev;
    },
    onError: (_e, _patch, prev) => queryClient.setQueryData(queryKeys.settings, prev),
    onSuccess: (next) => queryClient.setQueryData(queryKeys.settings, next),
  });
}
