/**
 * 표지 바꾸기 (04, PLANNING §4.1·§5) — 사용자별 오버라이드로 저장하고 공유 캐시(works·editions)는 건드리지 않음.
 * 책: 선택 회차 판본에 사진 / 영화: TMDB 포스터 중 하나.
 */

export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
/** DB 제약(user_cover_overrides_tmdb_path_format)과 같은 모양 */
const TMDB_POSTER_PATH = /^\/[A-Za-z0-9_-]+\.(jpg|png)$/;

export const isTmdbPosterPath = (path: string) => TMDB_POSTER_PATH.test(path);

export function tmdbPosterUrl(
  path: string,
  size: 'w185' | 'w342' | 'w500' = 'w500',
): string | null {
  return isTmdbPosterPath(path) ? `${TMDB_IMAGE_BASE}/${size}${path}` : null;
}

/** 카카오 책 표지 축소본 주소 — 검색 API 는 늘 120×174 를 줌 */
const KAKAO_THUMB = /^(https:\/\/search1\.kakaocdn\.net\/thumb\/)R120x174\.q85(\/\?fname=.+)$/;

/**
 * 화면에 그릴 크기(실제 픽셀 폭)에 맞는 표지 주소.
 * 카카오 표지는 주소의 크기 값만 바꾸면 더 큰 그림이 옴(정해진 값만 되고, 원본보다 키우지는 않음 — 원본 폭 약 460).
 * 저장된 주소는 그대로 두고 그릴 때만 바꿈. 그 밖의 주소(TMDB · 국립중앙도서관 · 사용자 사진)는 그대로.
 */
export function sharpCoverUrl(url: string, pixelWidth: number): string {
  if (pixelWidth <= 120) return url;
  return url.replace(KAKAO_THUMB, `$1${pixelWidth <= 300 ? 'R300x0' : 'R600x0'}.q85$2`);
}

export type CoverOverride = {
  id: string;
  workId: string | null;
  editionId: string | null;
  /** Storage 경로 ({user_id}/{id}.jpg) */
  photoPath: string | null;
  /** 서명 URL (비공개 버킷) */
  photoUrl: string | null;
  tmdbPosterPath: string | null;
  /** 책장 책등 색 (11 길게 누르기) — 표지와 같은 행에 둠 */
  spineColor?: string | null;
  /** 책등 사진 Storage 경로 ({user_id}/{id}.jpg, domain/spinePhoto) */
  spinePhotoPath?: string | null;
  /** 책등 사진 서명 URL */
  spinePhotoUrl?: string | null;
};

/** 오버라이드를 걸 대상 — 책은 판본이 있으면 판본, 없으면 작품 */
export type CoverTarget = { workId: string } | { editionId: string };

export function coverTarget(
  type: 'movie' | 'book',
  workId: string,
  editionId: string | null | undefined,
): CoverTarget {
  return type === 'book' && editionId ? { editionId } : { workId };
}

export function findOverride(
  overrides: CoverOverride[],
  target: CoverTarget,
): CoverOverride | undefined {
  return 'editionId' in target
    ? overrides.find((o) => o.editionId === target.editionId)
    : overrides.find((o) => o.workId === target.workId);
}

export type ResolvedCover = {
  uri: string | null;
  /** 서명 URL 은 매번 바뀌므로 디스크 캐시 키는 Storage 경로로 */
  cacheKey?: string;
  /** 사용자가 바꾼 표지인지 — "원래 표지로 되돌리기" 노출 */
  overridden: boolean;
};

/** 보여 줄 표지: 사용자 사진 → 고른 TMDB 포스터 → 판본 표지 → 작품 표지 */
export function resolveCover(
  override: CoverOverride | undefined,
  editionCoverUrl: string | null | undefined,
  workCoverUrl: string | null | undefined,
): ResolvedCover {
  if (override?.photoPath && override.photoUrl) {
    return { uri: override.photoUrl, cacheKey: override.photoPath, overridden: true };
  }
  const poster = override?.tmdbPosterPath ? tmdbPosterUrl(override.tmdbPosterPath) : null;
  if (poster) return { uri: poster, overridden: true };
  return { uri: editionCoverUrl ?? workCoverUrl ?? null, overridden: false };
}

/** 업로드 전 축소 크기 — 긴 변을 maxSide 이하로 (비율 유지, 확대하지 않음) */
export function fitWithin(
  width: number,
  height: number,
  maxSide = 1200,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export type PosterLanguage = 'ko' | 'en' | null;

export const POSTER_LANGUAGE_LABEL: Record<'ko' | 'en' | 'none', string> = {
  ko: '한국어',
  en: '영어',
  none: '글자 없음',
};
