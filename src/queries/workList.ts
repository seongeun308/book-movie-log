import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchWorkList, searchMyRecords } from '@/repositories/workList';

import { queryKeys } from './keys';

export type { RecordSearchKind } from '@/repositories/workList';

/** 08 리스트 — 내 작품 전부 (필터·정렬은 화면에서) */
export function useWorkList() {
  return useQuery({ queryKey: queryKeys.records.list, queryFn: fetchWorkList });
}

/** 필요할 때만 받는 리스트 (읽는 중인 책 리마인드 예약 등) — 같은 캐시를 씀 */
export function useWorkListWhen(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.records.list, queryFn: fetchWorkList, enabled });
}

/**
 * 08 내 기록 검색 — 리뷰·문장 내용까지 (서버). 제목은 화면에서 바로 거르므로
 * 이 결과가 늦게 와도 목록은 먼저 좁혀져 있음. 입력 중에는 직전 결과를 유지.
 */
export function useMyRecordSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: queryKeys.records.search(q),
    queryFn: () => searchMyRecords(q),
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
