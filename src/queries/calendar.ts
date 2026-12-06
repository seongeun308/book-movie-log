import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';

import { DEFAULT_SETTINGS, type AppSettings } from '@/domain/settings';
import type { IsoDate } from '@/domain/types';
import { fetchCalendarItems } from '@/repositories/calendar';
import { fetchSettings, updateSettings } from '@/repositories/settings';

import { queryClient } from './client';
import { queryKeys } from './keys';

/**
 * 07 캘린더 — 기간 안 회차. records.all 아래 키라 상태·날짜를 바꾸면 같이 새로 받음.
 * 스와이프로 기간을 넘기는 동안 직전 기간을 보여 줘 깜빡이지 않게.
 */
export function useCalendarItems(from: IsoDate, to: IsoDate) {
  return useQuery({
    queryKey: queryKeys.records.calendar(from, to),
    queryFn: () => fetchCalendarItems(from, to),
    placeholderData: keepPreviousData,
  });
}

/** 앞뒤 기간을 미리 받아 둠 — 스와이프하면 바로 보이게 */
export function prefetchCalendarItems(from: IsoDate, to: IsoDate) {
  return queryClient.prefetchQuery({
    queryKey: queryKeys.records.calendar(from, to),
    queryFn: () => fetchCalendarItems(from, to),
  });
}

/** 18 설정 — 아직 못 받았으면 기본값 */
export function useSettings(): AppSettings {
  const q = useQuery({
    queryKey: queryKeys.settings,
    queryFn: fetchSettings,
    staleTime: 5 * 60_000,
  });
  return q.data ?? DEFAULT_SETTINGS;
}

/** 설정 한 항목 바꾸기 — 화면에 먼저 반영, 실패하면 되돌림 (설정 화면은 M8) */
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
