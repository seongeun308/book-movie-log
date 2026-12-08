import { useMutation, useQuery } from '@tanstack/react-query';

import { DATE_FIELD, type RecordPatch } from '@/domain/status';
import {
  changeRecordStatus,
  deleteRecord,
  setCurrentPage,
  setRecordMeta,
  setRecordRating,
  updateRecord,
  type ChangeStatusInput,
  type RecordMeta,
} from '@/repositories/records';
import { needsExtras } from '@/domain/workExtras';
import { needsInfoRefresh } from '@/domain/workInfo';
import {
  fetchWorkDetail,
  type RoundRecord,
  type WorkDetail,
  type WorkInfo,
} from '@/repositories/workDetail';
import { refreshWorkExtras, refreshWorkInfo } from '@/repositories/works';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type {
  Creator,
  EditionDetail,
  RoundRecord,
  WorkDetail,
  WorkInfo,
} from '@/repositories/workDetail';

/** 04 작품 상세 */
export function useWorkDetail(workId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.works.detail(workId ?? ''),
    queryFn: () => fetchWorkDetail(workId!),
    enabled: !!workId,
  });
}

/**
 * 소개·출연진이 비어 있는 이전 작품이면 상세를 열 때 한 번 채우고 상세를 새로 받음.
 * 세션 동안 작품당 한 번만(실패·오프라인이면 조용히 넘어가고 다음 실행 때 다시).
 */
export function useWorkInfoRefresh(work: WorkInfo | undefined) {
  const workId = work?.id ?? '';
  return useQuery({
    queryKey: queryKeys.works.infoRefresh(workId),
    queryFn: async () => {
      const updated = await refreshWorkInfo(workId);
      if (updated)
        await queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(workId) });
      return updated;
    },
    enabled: !!work && needsInfoRefresh(work),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

/**
 * 책 목차 · 영화 원작 책 — 아직 받지 않았거나 30일이 지났으면 상세를 열 때 한 번 채우고 상세를 새로 받음.
 * 소개 채우기(useWorkInfoRefresh)와 같은 방식: 세션 동안 작품당 한 번, 실패하면 조용히 넘어감
 */
export function useWorkExtrasRefresh(work: WorkInfo | undefined) {
  const workId = work?.id ?? '';
  return useQuery({
    queryKey: queryKeys.works.extrasRefresh(workId),
    queryFn: async () => {
      const updated = await refreshWorkExtras(workId);
      if (updated)
        await queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(workId) });
      return updated;
    },
    enabled: !!work && needsExtras(work),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
}

/** 기록이 바뀌면 목록·검색 표시(이미 기록됨)도 새로 받음 */
function invalidateRecordViews(workId: string) {
  queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(workId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.records.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.searchAll });
  // 상태가 바뀌면 리뷰 숨김·복원(DB 트리거), 회차를 지우면 그 회차 리뷰·카드 표시가 바뀜
  queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.quotes.all });
}

/** 상세 캐시의 회차 하나를 바로 고쳐 둠 (실패하면 되돌림) */
async function patchRound(
  workId: string,
  recordId: string,
  patch: (r: RoundRecord) => RoundRecord,
): Promise<WorkDetail | undefined> {
  const key = queryKeys.works.detail(workId);
  await queryClient.cancelQueries({ queryKey: key });
  const prev = queryClient.getQueryData<WorkDetail>(key);
  if (prev) {
    queryClient.setQueryData<WorkDetail>(key, {
      ...prev,
      records: prev.records.map((r) => (r.id === recordId ? patch(r) : r)),
    });
  }
  return prev;
}

function rollback(workId: string, prev: WorkDetail | undefined) {
  if (prev) queryClient.setQueryData(queryKeys.works.detail(workId), prev);
}

export function useChangeStatus(workId: string) {
  return useMutation({
    mutationFn: (input: ChangeStatusInput) => changeRecordStatus(input),
    onMutate: (input) =>
      patchRound(workId, input.recordId, (r) => ({
        ...r,
        status: input.status,
        [DATE_FIELD[input.status]]: input.date,
      })),
    onError: (_e, _input, prev) => rollback(workId, prev),
    onSettled: () => invalidateRecordViews(workId),
  });
}

/** W11 웹 상태 모달 — 상태·날짜·평점 한 번에 (낙관적 갱신) */
export function useEditRecord(workId: string) {
  return useMutation({
    mutationFn: ({ recordId, patch }: { recordId: string; patch: RecordPatch }) =>
      updateRecord(recordId, patch),
    onMutate: ({ recordId, patch }) => patchRound(workId, recordId, (r) => ({ ...r, ...patch })),
    onError: (_e, _input, prev) => rollback(workId, prev),
    onSettled: () => invalidateRecordViews(workId),
  });
}

export function useSetRating(workId: string) {
  return useMutation({
    mutationFn: ({ recordId, rating }: { recordId: string; rating: number | null }) =>
      setRecordRating(recordId, rating),
    onMutate: ({ recordId, rating }) => patchRound(workId, recordId, (r) => ({ ...r, rating })),
    onError: (_e, _input, prev) => rollback(workId, prev),
    onSettled: () => invalidateRecordViews(workId),
  });
}

/** 회차 관람 방식 · 태그 (낙관적 갱신) — 태그가 바뀌면 리스트 필터용 태그 목록도 새로 받음 */
export function useSetRecordMeta(workId: string) {
  return useMutation({
    mutationFn: ({ recordId, meta }: { recordId: string; meta: RecordMeta }) =>
      setRecordMeta(recordId, meta),
    onMutate: ({ recordId, meta }) => patchRound(workId, recordId, (r) => ({ ...r, ...meta })),
    onError: (_e, _input, prev) => rollback(workId, prev),
    onSettled: () => invalidateRecordViews(workId),
  });
}

/** 책 진행률 — 현재 페이지 (낙관적 갱신). 홈 '지금 읽는 중' 카드도 새로 받음 */
export function useSetCurrentPage(workId: string) {
  return useMutation({
    mutationFn: ({ recordId, page }: { recordId: string; page: number | null }) =>
      setCurrentPage(recordId, page),
    onMutate: ({ recordId, page }) =>
      patchRound(workId, recordId, (r) => ({ ...r, currentPage: page })),
    onError: (_e, _input, prev) => rollback(workId, prev),
    onSettled: () => invalidateRecordViews(workId),
  });
}

export function useDeleteRecord(workId: string) {
  return useMutation({
    mutationFn: (recordId: string) => deleteRecord(recordId),
    onSettled: () => invalidateRecordViews(workId),
  });
}
