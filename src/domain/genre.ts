/**
 * 공통 장르 — IMPLEMENTATION §1 #7: SCREENS 장르 색상표의 12개를 영화·책 공통 장르로 사용.
 * 외부 분류 매핑은 genreMap.ts (Edge Function 과 같이 쓰는 순수 파일).
 */
import { genrePalettes, type ColorScheme, type GenreId } from '../theme/tokens';

import type { CommonGenre } from './genreMap';

export {
  mapKdc,
  mapKobisGenres,
  mapTmdbGenres,
  TMDB_GENRE_MAP,
  type CommonGenre,
} from './genreMap';

// genreMap.ts 의 CommonGenre 와 tokens.ts 의 GenreId 가 같은지 컴파일 때 확인
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const genreIdsMatch: Same<CommonGenre, GenreId> = true;
void genreIdsMatch;

export const COMMON_GENRES: readonly { id: CommonGenre; name: string }[] = [
  { id: 'drama', name: '드라마' },
  { id: 'romance', name: '로맨스' },
  { id: 'mystery', name: '미스터리' },
  { id: 'thriller', name: '스릴러' },
  { id: 'sf', name: 'SF' },
  { id: 'animation', name: '애니메이션' },
  { id: 'action', name: '액션' },
  { id: 'essay', name: '에세이' },
  { id: 'novel', name: '소설' },
  { id: 'humanities', name: '인문' },
  { id: 'history', name: '역사' },
  { id: 'etc', name: '기타' },
];

export function genreName(id: CommonGenre): string {
  return COMMON_GENRES.find((g) => g.id === id)?.name ?? '기타';
}

/** 장르 색 — 다크에서는 일부 장르가 다크 전용 색 (tokens.ts genreColorsDark) */
export function genreColor(id: CommonGenre, scheme: ColorScheme = 'light'): string {
  return genrePalettes[scheme][id];
}
