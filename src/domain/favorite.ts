/**
 * 찜 규칙 — 기록과 별개로 작품 단위로 담아 두는 표시.
 *
 * - 사용자 + 작품당 하나. 기록이 없는 작품도, 이미 보거나 읽은 작품도 찜할 수 있음.
 * - 기록 추가 · 상태 변경 · 기록 삭제와 무관 — 사용자가 직접 풀 때만 풀림.
 * - 풀기는 deleted_at, 다시 찜하면 같은 행을 되살리고 찜한 시각(favoritedAt)을 새로 찍음 → 최근 찜한 순의 맨 앞.
 * DB 의 같은 규칙: 20261227000000_favorites.sql (유일 제약 · set_favorited_at).
 *
 * 검색 결과의 하트는 서버 응답이 아니라 이 목록과 맞춰서 그림 — 검색이 느려지지 않고, 상세 · 목록과 어긋나지 않음.
 */
import type { SearchItem } from './search';
import type { WorkType } from './types';

export type Favorite = {
  workId: string;
  /** 책: 찜할 때 고른 판본 */
  editionId: string | null;
  /** ISO 시각 */
  favoritedAt: string;
  type: WorkType;
  /** 작품 정보를 아직 받지 못했으면 빈 글자 — 하트에는 쓰고 목록에는 넣지 않음 */
  title: string;
  /** 감독 / 저자 (옮긴이 제외) */
  creators: string[];
  coverUrl: string | null;
  coverCacheKey?: string;
  /** 검색 결과와 맞추는 값 */
  source: string;
  sourceId: string | null;
  /** 책: 묶기 키 (직접 등록한 작품은 null — 다른 판본으로 보지 않음) */
  groupKey: string | null;
  isbns: string[];
};

export type FavoriteFilter = 'all' | WorkType;

/** 최근 찜한 순 (같은 시각이면 작품 id 로 순서를 고정) */
export function sortFavorites(favorites: readonly Favorite[]): Favorite[] {
  return [...favorites].sort(
    (a, b) =>
      Date.parse(b.favoritedAt) - Date.parse(a.favoritedAt) ||
      (a.workId < b.workId ? -1 : a.workId > b.workId ? 1 : 0),
  );
}

/** "찜한 작품" 목록 — 탭으로 거르고 최근 찜한 순 */
export function listFavorites(favorites: readonly Favorite[], filter: FavoriteFilter): Favorite[] {
  return sortFavorites(favorites.filter((f) => f.title && (filter === 'all' || f.type === filter)));
}

/** 탭 옆 개수 */
export function favoriteCounts(favorites: readonly Favorite[]): Record<FavoriteFilter, number> {
  const movie = listFavorites(favorites, 'movie').length;
  const book = listFavorites(favorites, 'book').length;
  return { all: movie + book, movie, book };
}

/** 목록에 보일 판본 — 고른 판본, 표지가 없으면 표지가 있는 첫 판본 */
export function pickFavoriteEdition<T extends { id: string; coverUrl: string | null }>(
  editionId: string | null,
  editions: readonly T[],
): T | null {
  const chosen = editions.find((e) => e.id === editionId) ?? null;
  return chosen?.coverUrl ? chosen : (editions.find((e) => e.coverUrl) ?? chosen);
}

export type KnownWork = { workId: string; editionId: string | null };

type MatchItem = Pick<
  SearchItem,
  'type' | 'source' | 'sourceId' | 'isbn13' | 'groupKey' | 'recorded' | 'otherEdition'
>;

/**
 * 검색 결과가 가리키는, 이미 아는 작품 — 없으면 null(공유 캐시에 저장해야 id 가 생김).
 * 하트 표시 · 찜하기 · 상세 열기가 모두 이것을 써서 같은 작품을 가리킴.
 *   1. 기록한 작품  2. 찜한 작품 중 같은 원본 id · ISBN  3. 다른 판본을 기록한 작품  4. 찜한 작품 중 같은 책(묶기 키)
 */
export function knownWork(item: MatchItem, favorites: readonly Favorite[]): KnownWork | null {
  const { recorded, otherEdition } = item;
  if (recorded) return { workId: recorded.workId, editionId: recorded.editionId };

  const sameType = favorites.filter((f) => f.type === item.type);
  const exact = sameType.find((f) =>
    item.type === 'movie'
      ? f.source === item.source && f.sourceId === item.sourceId
      : !!item.isbn13 && f.isbns.includes(item.isbn13),
  );
  if (exact) return { workId: exact.workId, editionId: exact.editionId };
  if (item.type === 'movie') return null;

  if (otherEdition) return { workId: otherEdition.workId, editionId: otherEdition.editionId };
  const sameBook = item.groupKey
    ? sortFavorites(sameType).find((f) => f.groupKey === item.groupKey)
    : undefined;
  return sameBook ? { workId: sameBook.workId, editionId: sameBook.editionId } : null;
}

export function isFavorite(workId: string | null | undefined, favorites: readonly Favorite[]) {
  return !!workId && favorites.some((f) => f.workId === workId);
}

/** 화면에 먼저 반영할 목록 (낙관적 갱신) — 이미 찜한 작품을 다시 찜해도 순서는 그대로 */
export function withFavorite(
  favorites: readonly Favorite[],
  change: { workId: string; favorite: boolean; preview?: Omit<Favorite, 'workId' | 'favoritedAt'> },
  nowIso: string,
): Favorite[] {
  const exists = isFavorite(change.workId, favorites);
  if (!change.favorite) return favorites.filter((f) => f.workId !== change.workId);
  if (exists) return [...favorites];
  const preview = change.preview ?? {
    editionId: null,
    type: 'movie' as const,
    title: '',
    creators: [],
    coverUrl: null,
    source: '',
    sourceId: null,
    groupKey: null,
    isbns: [],
  };
  return [{ ...preview, workId: change.workId, favoritedAt: nowIso }, ...favorites];
}

/** 하트 버튼을 읽어 주는 말 */
export function favoriteLabel(title: string, favorite: boolean): string {
  return `${title} ${favorite ? '찜 풀기' : '찜하기'}`;
}
