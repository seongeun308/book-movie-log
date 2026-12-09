/**
 * 포스터 액자 치수 — posterWall(벽 정렬·줄)과 wallLayout(살롱 배치)이 같이 쓴다.
 * 두 모듈이 서로를 불러오지 않도록 여기에 둔다.
 */

/** 포스터 비율 (세로/가로) — Cover 기본값과 같음, 2:3 포스터 */
export const POSTER_ASPECT = 1.48;

export type FrameSize = {
  /** 액자 바깥 폭 = 칸 폭 */
  width: number;
  /** 흰 액자 테두리 두께 */
  border: number;
  posterWidth: number;
  posterHeight: number;
  /** 액자 바깥 높이 */
  height: number;
};

/** 흰 액자 치수 — 테두리는 폭의 6%(최소 4px), 안에 2:3 포스터 */
export function frameSize(width: number, borderRatio = 0.06, minBorder = 4): FrameSize {
  const border = Math.max(minBorder, Math.round(width * borderRatio));
  const posterWidth = Math.max(0, width - border * 2);
  const posterHeight = Math.round(posterWidth * POSTER_ASPECT);
  return { width, border, posterWidth, posterHeight, height: posterHeight + border * 2 };
}
