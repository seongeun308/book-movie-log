import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { IsoDate } from '@/domain/types';
import { fetchCalendarItems } from '@/repositories/calendar';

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
