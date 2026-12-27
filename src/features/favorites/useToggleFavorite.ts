import { isFavorite, type Favorite } from '@/domain/favorite';
import { showSaveError } from '@/lib/saveError';
import { useFavorites, useSetFavorite, type SetFavoriteVars } from '@/queries/favorites';

const NONE: readonly Favorite[] = [];

/** 찜하기 · 풀기 + 실패 알림(다시 시도). 04 · W3 상세와 찜한 작품 목록이 씀 */
export function useToggleFavorite() {
  const favorites = useFavorites();
  const { mutateAsync } = useSetFavorite();
  const list = favorites.data ?? NONE;

  // mutate 의 onError 는 마지막 호출 · 떠 있는 화면에서만 불려, 연달아 풀거나 화면을 떠나면 안내가 빠짐
  const set = (vars: SetFavoriteVars): void => {
    mutateAsync(vars).catch((e: unknown) =>
      showSaveError(e, { retry: () => set(vars), what: vars.favorite ? '찜' : '찜 해제' }),
    );
  };

  return {
    /** 찜 목록을 받기 전에는 하트가 맞는지 알 수 없어 누를 수 없음 */
    ready: !!favorites.data,
    favorites: list,
    isFavorite: (workId: string) => isFavorite(workId, list),
    set,
  };
}
