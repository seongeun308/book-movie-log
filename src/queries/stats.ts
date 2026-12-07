import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { StatsPeriod } from '@/domain/stats';
import { bucketOf } from '@/domain/statsCharts';
import { fetchDoneRounds, fetchStatsAllTime, fetchStatsOverview } from '@/repositories/stats';

import { queryKeys } from './keys';

/** 09 기본 통계 — 완료 회차. records.all 아래라 상태를 바꾸면 같이 새로 받음 */
export function useDoneRounds() {
  return useQuery({ queryKey: queryKeys.records.done, queryFn: fetchDoneRounds });
}

/**
 * 09 · W6 그 기간의 그래프·장르·평점 집계 (stats_overview RPC).
 * 기간을 옮기는 동안 앞 기간 그림을 남겨 둬 화면이 깜빡이지 않게.
 */
export function useStatsOverview(period: StatsPeriod) {
  const from = period.view === 'all' ? null : period.from;
  const to = period.view === 'all' ? null : period.to;
  const bucket = bucketOf(period.view);
  return useQuery({
    queryKey: queryKeys.records.statsOverview(from, to, bucket),
    queryFn: () => fetchStatsOverview(from, to, bucket),
    placeholderData: keepPreviousData,
  });
}

/** 09-1 · W16 전체 기간 전용 — 첫 기록일 · 리뷰/문장 수 · 여러 번 찾은 작품 · 기록의 순간들 */
export function useStatsAllTime(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.records.statsAllTime,
    queryFn: fetchStatsAllTime,
    enabled,
  });
}
