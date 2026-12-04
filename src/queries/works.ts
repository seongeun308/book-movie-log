import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';

import type { SearchScope } from '@/domain/search';
import { createRecord, type CreateRecordInput } from '@/repositories/records';
import {
  createManualWork,
  importWork,
  searchWorks,
  type ImportInput,
  type ManualWorkInput,
} from '@/repositories/works';

import { queryClient } from './client';
import { queryKeys } from './keys';

export { ApiError } from '@/repositories/errors';
export type { ImportResult } from '@/repositories/works';

/** 03 검색 — 검색어는 화면에서 300ms 디바운스한 값 */
export function useWorkSearch(query: string, scope: SearchScope) {
  const q = query.trim();
  return useQuery({
    queryKey: queryKeys.search(scope, q),
    queryFn: () => searchWorks(q, scope),
    enabled: q.length > 0,
    staleTime: 60_000,
    retry: false,
    // 입력 중에는 이전 결과를 유지해 목록이 깜빡이지 않게
    placeholderData: keepPreviousData,
  });
}

export function useImportWork() {
  return useMutation({ mutationFn: (input: ImportInput) => importWork(input) });
}

export function useCreateManualWork() {
  return useMutation({ mutationFn: (input: ManualWorkInput) => createManualWork(input) });
}

export function useCreateRecord() {
  return useMutation({
    mutationFn: (input: CreateRecordInput) => createRecord(input),
    onSuccess: (_data, input) => {
      // 검색 결과의 "이미 기록됨" 표시와 기록 목록·작품 상세를 새로 받음
      queryClient.invalidateQueries({ queryKey: queryKeys.searchAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.records.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(input.workId) });
    },
  });
}
