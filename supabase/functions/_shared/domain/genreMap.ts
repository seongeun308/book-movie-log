// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 외부 분류 → 공통 장르 매핑 (IMPLEMENTATION §1 #7). 2차본 (Phase 2 ④ 통계 확장 때 KDC 다듬음).
 * 바꾸면 새로 등록하는 작품부터 적용 — 이미 저장된 works.common_genres 는 그대로.
 * import 없는 순수 파일 — Edge Function 이 같은 파일을 복사해 씀 (scripts/sync-edge-domain.mjs).
 */

/** 공통 장르 12개 — theme/tokens.ts 의 GenreId 와 같아야 함 (genre.ts 에서 타입으로 확인) */
export type CommonGenre =
  | 'drama'
  | 'romance'
  | 'mystery'
  | 'thriller'
  | 'sf'
  | 'animation'
  | 'action'
  | 'essay'
  | 'novel'
  | 'humanities'
  | 'history'
  | 'etc';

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

export function mapTmdbGenres(ids: readonly number[]): CommonGenre[] {
  return finalize(ids.map((id) => TMDB_GENRE_MAP[id]));
}

/** KOBIS 장르명("멜로/로맨스", "공포(호러)" …) — 더 구체적인 규칙이 위에 오도록 */
const KOBIS_RULES: readonly [RegExp, CommonGenre][] = [
  [/애니메이션/, 'animation'],
  [/멜로|로맨스/, 'romance'],
  [/미스터리/, 'mystery'],
  [/스릴러|범죄|공포|호러/, 'thriller'],
  [/SF|판타지/, 'sf'],
  [/액션|어드벤처|서부|웨스턴/, 'action'],
  [/사극|전쟁/, 'history'],
  [/다큐멘터리/, 'humanities'],
  [/드라마|코미디|가족/, 'drama'],
];

export function mapKobisGenres(names: readonly string[]): CommonGenre[] {
  return finalize(names.map((n) => KOBIS_RULES.find(([re]) => re.test(n))?.[1]));
}

/**
 * KDC(한국십진분류) → 공통 장르. 국립중앙도서관 서지정보의 KDC 값("813.7", "814.6" …)을 씀.
 * 문학(800)은 언어별 10단위 안에서 끝자리로 갈래를 나눔:
 *   x1 시 · x2 희곡 · x3 소설 → 소설(문학 창작 묶음)
 *   x4 수필 · x5 연설 · x6 일기·서간 · x7 풍자 · x8 르포르타주 → 에세이
 * 추리·SF 같은 소설 세부 장르는 KDC로 알 수 없어 '소설'로 둠 — 사용자가 고칠 수 있게.
 * 비문학: 철학·종교·사회과학(100~399) · 자연과학(400) · 예술(600) · 언어(700) → 인문(교양 묶음),
 * 역사(900~979) → 역사, 지리·여행기(980~989) → 에세이, 만화(657) → 애니메이션, 총류·기술과학 → 기타.
 */
export function mapKdc(kdc: string | null | undefined): CommonGenre[] {
  const m = kdc?.trim().match(/^(\d{3})/);
  if (!m) return ['etc'];
  const n = Number(m[1]);
  if (n === 657) return ['animation']; // 만화·애니메이션
  if (n >= 800 && n < 900) {
    const form = n % 10;
    return form >= 4 && form <= 8 ? ['essay'] : ['novel'];
  }
  if (n >= 900 && n < 980) return ['history'];
  if (n >= 980 && n < 990) return ['essay']; // 지리 · 여행기
  if (n >= 100 && n < 500) return ['humanities']; // 철학·종교·사회과학·자연과학
  if (n >= 600 && n < 800) return ['humanities']; // 예술 · 언어
  return ['etc'];
}

function finalize(list: readonly (CommonGenre | undefined)[]): CommonGenre[] {
  const out: CommonGenre[] = [];
  for (const g of list) if (g && !out.includes(g)) out.push(g);
  // 다른 장르가 있으면 '기타'는 뺌
  const filtered = out.length > 1 ? out.filter((g) => g !== 'etc') : out;
  return filtered.length ? filtered : ['etc'];
}
