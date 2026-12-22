import { useMutation, useQuery } from '@tanstack/react-query';

import { withFavorite, type Favorite } from '@/domain/favorite';
import { fetchFavorites, setFavorite, type SetFavoriteInput } from '@/repositories/favorites';

import { queryClient } from './client';
import { queryKeys } from './keys';

/** 내가 찜한 작품 전부 — 검색 · 상세 · "찜한 작품" 이 이 캐시 하나를 봄 */
export function useFavorites() {
  return useQuery({ queryKey: queryKeys.favorites, queryFn: fetchFavorites });
}

export type SetFavoriteVars = SetFavoriteInput & {
  /** 화면에 먼저 보여 줄 작품 정보 */
  preview?: Omit<Favorite, 'workId' | 'favoritedAt'>;
};

const SET_FAVORITE = ['set-favorite'] as const;

/**
 * 찜하기 · 풀기 — 화면은 바로 바뀌고(낙관적 갱신) 실패하면 그 작품만 되돌림.
 * 여러 번 누르면 순서대로 저장(scope)하고, 마지막 저장이 끝난 뒤에만 새로 읽어 하트가 깜빡이지 않게 함.
 */
export function useSetFavorite() {
  return useMutation({
    mutationKey: SET_FAVORITE,
    scope: { id: SET_FAVORITE[0] },
    mutationFn: ({ preview: _preview, ...input }: SetFavoriteVars) => setFavorite(input),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.favorites });
      const prev = queryClient.getQueryData<Favorite[]>(queryKeys.favorites);
      if (!prev) return undefined;
      queryClient.setQueryData<Favorite[]>(
        queryKeys.favorites,
        withFavorite(prev, vars, new Date().toISOString()),
      );
      return prev.find((f) => f.workId === vars.workId) ?? null;
    },
    onError: (_e, vars, before) => {
      if (before === undefined) return;
      queryClient.setQueryData<Favorite[]>(queryKeys.favorites, (cur) => {
        const rest = (cur ?? []).filter((f) => f.workId !== vars.workId);
        return before ? [...rest, before] : rest;
      });
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: SET_FAVORITE }) > 1) return;
      return queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    },
  });
}
