import { useQuery } from '@tanstack/react-query';

import { fetchDoneRounds } from '@/repositories/stats';

import { queryKeys } from './keys';

/** 09 기본 통계 — 완료 회차. records.all 아래라 상태를 바꾸면 같이 새로 받음 */
export function useDoneRounds() {
  return useQuery({ queryKey: queryKeys.records.done, queryFn: fetchDoneRounds });
}
