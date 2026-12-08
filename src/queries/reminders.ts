import { useMutation, useQuery } from '@tanstack/react-query';

import { DEFAULT_REMINDER_PREFS, type ReminderPrefs } from '@/domain/reminder';
import { fetchReminderPrefs, saveReminderPrefs } from '@/repositories/reminders';

import { queryClient } from './client';
import { queryKeys } from './keys';

/** 18 알림 설정 (기기) — 읽기 전이면 undefined (예약을 기본값으로 지우지 않게) */
export function useReminderPrefsQuery() {
  return useQuery({
    queryKey: queryKeys.reminderPrefs,
    queryFn: fetchReminderPrefs,
    staleTime: Infinity,
  });
}

export function useReminderPrefs(): ReminderPrefs {
  return useReminderPrefsQuery().data ?? DEFAULT_REMINDER_PREFS;
}

/** 알림 설정 한 항목 바꾸기 — 화면에 먼저 반영 */
export function useUpdateReminderPrefs() {
  return useMutation({
    mutationFn: async (patch: Partial<ReminderPrefs>) => {
      const cur = queryClient.getQueryData<ReminderPrefs>(queryKeys.reminderPrefs);
      return saveReminderPrefs({ ...(cur ?? (await fetchReminderPrefs())), ...patch });
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.reminderPrefs });
      const prev = queryClient.getQueryData<ReminderPrefs>(queryKeys.reminderPrefs);
      queryClient.setQueryData<ReminderPrefs>(queryKeys.reminderPrefs, {
        ...(prev ?? DEFAULT_REMINDER_PREFS),
        ...patch,
      });
      return prev;
    },
    onError: (_e, _patch, prev) => queryClient.setQueryData(queryKeys.reminderPrefs, prev),
  });
}
