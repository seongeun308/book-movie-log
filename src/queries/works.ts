import { keepPreviousData, useMutation, useQueries, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { coverTarget } from '@/domain/cover';
import {
  scopeSearchResponse,
  shouldWarmUpSearch,
  type ExtentRequest,
  type SearchExtent,
  type SearchItem,
  type SearchResponse,
  type SearchScope,
} from '@/domain/search';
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
  warmUpSearch,
  type ImportInput,
  type ManualWorkInput,
} from '@/repositories/works';

import { queryClient } from './client';
import { queryKeys } from './keys';

export { ApiError } from '@/repositories/errors';
export type { ImportResult, RecordedSummary } from '@/repositories/works';

/** 검색 결과를 다시 묻지 않는 시간 — 같은 검색어를 미리보기 · 결과 화면 · 범위 바꾸기에서 다시 씀 */
const SEARCH_STALE_MS = 10 * 60_000;

let lastSearchWarmUp: number | null = null;

/** 검색 함수를 미리 깨움 — 글자를 치는 동안 함수가 떠서 첫 검색이 빨라짐 (30초에 한 번) */
export function warmUpSearchIfIdle() {
  const now = Date.now();
  if (!shouldWarmUpSearch(lastSearchWarmUp, now)) return;
  lastSearchWarmUp = now;
  void warmUpSearch();
}

/**
 * 검색 화면이 열릴 때 깨움. 메뉴바 · 홈처럼 계속 떠 있는 검색창은 열어 둔 사이 함수가 다시 내려가므로
 * (1분 안팎) 누를 때도 warmUpSearchIfIdle 을 부름.
 */
export function useWarmUpSearch() {
  useEffect(warmUpSearchIfIdle, []);
}

/**
 * 03 검색 · W10 · 웹 상단 미리보기 — 검색어는 화면에서 디바운스한 값(useSearchQuery).
 * 서버에는 늘 '전체'로 한 번만 묻고 범위는 화면에서 거름(scopeSearchResponse) → 범위를 바꿔도 새 요청 없음.
 */
export function useWorkSearch(query: string, scope: SearchScope) {
  const q = query.trim();
  return useQuery({
    queryKey: queryKeys.search(q),
    queryFn: () => searchWorks(q, 'all'),
    enabled: q.length > 0,
    staleTime: SEARCH_STALE_MS,
    gcTime: SEARCH_STALE_MS,
    retry: false,
    // 입력 중에는 이전 결과를 유지해 목록이 깜빡이지 않게
    placeholderData: keepPreviousData,
    select: (res: SearchResponse) => scopeSearchResponse(res, scope),
  });
}

/**
 * W10 — 검색 결과가 뜬 뒤 쪽수·러닝타임을 따로 받음. 실패해도 카드는 그대로(값만 빠짐).
 * 화면에 보이는 카드 묶음(domain/search extentBatches)마다 한 번 — 이미 물은 묶음은 다시 묻지 않음.
 */
export function useSearchExtents(batches: readonly ExtentRequest[][]) {
  return useQueries({
    queries: batches.map((requests) => ({
      queryKey: queryKeys.searchExtents(requests.map((r) => r.key).join(',')),
      queryFn: () => fetchSearchExtents(requests),
      staleTime: Infinity,
      retry: false,
    })),
    combine: (results) => {
      const all: Record<string, SearchExtent> = {};
      for (const r of results) Object.assign(all, r.data);
      return all;
    },
  });
}

/** 검색 결과 → import-work 요청 */
export function importInputOf(item: SearchItem, attachToWorkId?: string): ImportInput {
  return item.type === 'movie'
    ? {
        type: 'movie',
        source: item.source === 'kobis' ? 'kobis' : 'tmdb',
        sourceId: item.sourceId,
      }
    : { type: 'book', isbn13: item.isbn13 ?? item.sourceId, attachToWorkId };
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
