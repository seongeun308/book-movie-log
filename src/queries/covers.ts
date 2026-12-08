import { useMutation, useQuery } from '@tanstack/react-query';

import type { CoverTarget } from '@/domain/cover';
import { compressForUpload, cropSpineForUpload } from '@/lib/image';
import type { WorkListItem } from '@/domain/workList';
import {
  fetchTmdbPosters,
  resetCover,
  setPhotoCover,
  setSpineColor,
  setSpinePhoto,
  setTmdbPoster,
} from '@/repositories/covers';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type { TmdbPoster } from '@/repositories/covers';

/**
 * 표지는 리스트뿐 아니라 캘린더·홈·서재·통계(모두 records.all 아래)와
 * 리뷰·문장 피드에도 나오므로 전부 새로 받음
 */
function invalidate(workId: string) {
  queryClient.invalidateQueries({ queryKey: queryKeys.records.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.quotes.all });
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

export type SpineColorInput = { target: CoverTarget; color: string | null };

/**
 * 11 책장 · W5 — 책등 색 바꾸기. 책장(리스트 캐시)에 바로 칠해 두고, 실패하면 되돌림.
 * 표지는 그대로라 리스트 캐시만 새로 받음.
 */
export function useSetSpineColor(workId: string) {
  const key = queryKeys.records.list;
  return useMutation({
    mutationFn: ({ target, color }: SpineColorInput) => setSpineColor(target, color),
    onMutate: async ({ color }: SpineColorInput) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WorkListItem[]>(key);
      // 색을 고르거나 원래 색으로 돌리면 책등 사진은 지워짐 (repositories/covers setSpineColor)
      queryClient.setQueryData<WorkListItem[]>(key, (items) =>
        items?.map((it) =>
          it.workId === workId && it.spine
            ? {
                ...it,
                spine: { ...it.spine, overrideColor: color, photoUrl: null, photoCacheKey: null },
              }
            : it,
        ),
      );
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export type SpinePhotoInput = {
  target: CoverTarget;
  uri: string;
  crop: { originX: number; originY: number; width: number; height: number };
};

/** 11 책장 — 책등 사진 (자르기 · 압축 → 업로드 → 오버라이드). 사진이라 낙관적 갱신 없이 다시 받음 */
export function useSetSpinePhoto() {
  const key = queryKeys.records.list;
  return useMutation({
    mutationFn: async ({ target, uri, crop }: SpinePhotoInput) =>
      setSpinePhoto(target, await cropSpineForUpload(uri, crop)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
