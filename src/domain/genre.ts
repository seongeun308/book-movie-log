/**
 * 공통 장르 — IMPLEMENTATION §1 #7: SCREENS 장르 색상표의 12개를 영화·책 공통 장르로 사용.
 * 아래 매핑은 1차본. 세부 조정은 Phase 2 통계 작업 때 (DB genre_mappings 와 함께 갱신).
 */
import { genrePalettes, type ColorScheme, type GenreId } from '../theme/tokens';

export type CommonGenre = GenreId;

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

/** TMDB 장르 ID → 공통 장르 */
export const TMDB_GENRE_MAP: Readonly<Record<number, CommonGenre>> = {
  28: 'action', // Action
  12: 'action', // Adventure
  37: 'action', // Western
  16: 'animation', // Animation
  35: 'drama', // Comedy
  18: 'drama', // Drama
  10751: 'drama', // Family
  10749: 'romance', // Romance
  9648: 'mystery', // Mystery
  53: 'thriller', // Thriller
  80: 'thriller', // Crime
  27: 'thriller', // Horror
  878: 'sf', // Science Fiction
  14: 'sf', // Fantasy
  36: 'history', // History
  10752: 'history', // War
  99: 'humanities', // Documentary
  10402: 'etc', // Music
  10770: 'etc', // TV Movie
};

/**
 * 알라딘 categoryName("국내도서>소설/시/희곡>추리/미스터리소설>한국 추리/미스터리소설")
 * 경로 안 단어로 판단. 더 구체적인 규칙이 위에 오도록 순서가 중요함.
 */
const ALADIN_RULES: readonly [RegExp, CommonGenre][] = [
  [/추리|미스터리/, 'mystery'],
  [/스릴러|호러|공포/, 'thriller'],
  [/SF|과학소설|판타지/, 'sf'],
  [/로맨스|연애/, 'romance'],
  [/만화|그래픽노블|라이트노벨/, 'animation'],
  [/에세이|산문/, 'essay'],
  [/역사/, 'history'],
  [/인문|철학|종교|사회과학|심리|예술/, 'humanities'],
  [/소설|희곡|시>|>시$|문학/, 'novel'],
];

export function mapTmdbGenres(ids: readonly number[]): CommonGenre[] {
  return finalize(ids.map((id) => TMDB_GENRE_MAP[id]));
}

export function mapAladinCategory(categoryName: string | null | undefined): CommonGenre[] {
  if (!categoryName) return ['etc'];
  // 첫 단계("국내도서")는 의미 없음
  const path = categoryName.split('>').slice(1).join('>');
  const hit = ALADIN_RULES.find(([re]) => re.test(path));
  return [hit ? hit[1] : 'etc'];
}

function finalize(list: readonly (CommonGenre | undefined)[]): CommonGenre[] {
  const out: CommonGenre[] = [];
  for (const g of list) if (g && !out.includes(g)) out.push(g);
  // 다른 장르가 있으면 '기타'는 뺌
  const filtered = out.length > 1 ? out.filter((g) => g !== 'etc') : out;
  return filtered.length ? filtered : ['etc'];
}
