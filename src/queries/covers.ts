import { useMutation, useQuery } from '@tanstack/react-query';

import type { CoverTarget } from '@/domain/cover';
import { compressForUpload } from '@/lib/image';
import { fetchTmdbPosters, resetCover, setPhotoCover, setTmdbPoster } from '@/repositories/covers';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type { TmdbPoster } from '@/repositories/covers';

function invalidate(workId: string) {
  queryClient.invalidateQueries({ queryKey: queryKeys.records.list });
  return queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(workId) });
}

/** 영화 포스터 목록 (TMDB) */
export function useTmdbPosters(workId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.works.tmdbPosters(workId ?? ''),
    queryFn: () => fetchTmdbPosters(workId!),
    enabled: !!workId,
    staleTime: 60 * 60_000,
  });
}

export type PhotoInput = { target: CoverTarget; uri: string; width: number; height: number };

/** 책: 사진으로 표지 바꾸기 (압축 → 업로드 → 오버라이드) */
export function useSetCoverPhoto(workId: string) {
  return useMutation({
    mutationFn: async ({ target, uri, width, height }: PhotoInput) =>
      setPhotoCover(target, await compressForUpload(uri, width, height)),
    onSettled: () => invalidate(workId),
  });
}

export function useSetTmdbPoster(workId: string) {
  return useMutation({
    mutationFn: (posterPath: string) => setTmdbPoster(workId, posterPath),
    onSettled: () => invalidate(workId),
  });
}

export function useResetCover(workId: string) {
  return useMutation({
    mutationFn: (target: CoverTarget) => resetCover(target),
    onSettled: () => invalidate(workId),
  });
}
