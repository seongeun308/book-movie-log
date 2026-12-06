import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';

import { coverTarget } from '@/domain/cover';
import { extentRequests, type SearchItem, type SearchScope } from '@/domain/search';
import type { IsoDate, RecordStatus } from '@/domain/types';
import { compressForUpload } from '@/lib/image';
import { setPhotoCover } from '@/repositories/covers';
import { createRecord, type CreateRecordInput } from '@/repositories/records';
import {
  createManualWork,
  fetchRecordedSummaries,
  fetchSearchExtents,
  importWork,
  searchWorks,
  type ImportInput,
  type ManualWorkInput,
} from '@/repositories/works';

import { queryClient } from './client';
import { queryKeys } from './keys';

export { ApiError } from '@/repositories/errors';
export type { ImportResult, RecordedSummary } from '@/repositories/works';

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

/**
 * W10 — 검색 결과가 뜬 뒤 쪽수·러닝타임을 따로 받음. 실패해도 카드는 그대로(값만 빠짐).
 * 결과(판본 포함)의 키 목록이 같으면 다시 묻지 않음.
 */
export function useSearchExtents(items: readonly SearchItem[] | undefined) {
  const requests = extentRequests(items ?? []);
  const keys = requests.map((r) => r.key).join(',');
  return useQuery({
    queryKey: queryKeys.searchExtents(keys),
    queryFn: () => fetchSearchExtents(requests),
    enabled: requests.length > 0,
    staleTime: Infinity,
    retry: false,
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

/** W10 — 검색 결과 중 이미 기록한 작품의 회차 수·대표 평점 (records.all 아래라 기록이 바뀌면 새로 받음) */
export function useRecordedSummaries(workIds: string[]) {
  const ids = [...new Set(workIds)].sort();
  return useQuery({
    queryKey: [...queryKeys.records.all, 'summaries', ...ids],
    queryFn: () => fetchRecordedSummaries(ids),
    enabled: ids.length > 0,
    staleTime: 30_000,
  });
}

export type ManualRegisterInput = ManualWorkInput & {
  /** 고른 표지 사진 (웹 파일 선택) — 없으면 기본 표지 */
  photo: { uri: string; width: number; height: number } | null;
  status: RecordStatus;
  date: IsoDate | null;
};

/**
 * W20 직접 등록 — 작품(+판본) 저장 → 표지 사진 압축 업로드 → 첫 기록.
 * 표지 업로드가 실패해도 작품·기록은 남기고 coverFailed 로 알림 (표지는 상세에서 다시 바꿀 수 있음)
 */
export function useManualRegister() {
  return useMutation({
    mutationFn: async ({ photo, status, date, ...work }: ManualRegisterInput) => {
      const { workId, editionId } = await createManualWork(work);
      let coverFailed = false;
      if (photo) {
        try {
          const jpeg = await compressForUpload(photo.uri, photo.width, photo.height);
          await setPhotoCover(coverTarget(work.type, workId, editionId ?? undefined), jpeg);
        } catch {
          coverFailed = true;
        }
      }
      const record = await createRecord({ workId, editionId, status, date });
      return { workId, editionId, recordId: record.id, coverFailed };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.searchAll });
      queryClient.invalidateQueries({ queryKey: queryKeys.records.all });
    },
  });
}
