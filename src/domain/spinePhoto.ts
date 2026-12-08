/**
 * 책등 사진 (PLANNING §4.6 "사용자 보정: 책등 사진 촬영으로 실제 책등 이미지 사용", P2 · SCREENS 11).
 *
 * - 찍은(고른) 사진에서 책등 모양(세로로 긴) 사각형을 골라 잘라 올림. 비율은 책장에 그려지는
 *   그 책의 책등 비율(두께 : 높이) — 늘이거나 눌리지 않게.
 * - 저장: user_cover_overrides.spine_image_path (covers/{user_id}/… 비공개 버킷, 표지 사진과 같은 권한)
 * - 보이는 순서: 책등 사진 > 고른 색 > 판본 색 > 표지 대표색 > 장르 색. 사진과 고른 색은 둘 중 하나 —
 *   색을 고르거나 "원래 색"으로 돌리면 사진은 지워짐 (repositories/covers).
 * - 오프라인: 올리기 · 지우기는 연결됐을 때만(표지 사진과 같음). 서명 URL 을 못 받으면 색으로 그림.
 */
import { fitWithin } from './cover';
import { SHELF_SCALE_MOBILE, spineSize, type SpineInfo } from './shelf';

export type CropRect = { x: number; y: number; width: number; height: number };

/** 업로드할 책등 사진 높이 상한 — 책장에서 가장 크게 그려도(웹 270mm ≈ 216px, 3배 화면) 충분 */
export const SPINE_PHOTO_MAX_SIDE = 900;
/** 고르는 틀이 사진 높이의 이만큼보다 작아지지 않게 */
export const SPINE_CROP_MIN_FRACTION = 0.2;
/** 처음 틀 — 사진 높이의 90% (책을 세워 화면 가득 찍었다고 보고) */
export const SPINE_CROP_START_FRACTION = 0.9;

/** 책등 비율(가로 ÷ 세로) — 책장에 그려지는 책등과 같음 (iOS 비율 기준, 웹도 거의 같음) */
export function spinePhotoAspect(spine: SpineInfo | null | undefined): number {
  const { width, height } = spineSize(spine, SHELF_SCALE_MOBILE);
  return width / height;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 틀을 사진 안으로 (크기는 그대로, 위치만) */
function inside(r: CropRect, imgW: number, imgH: number): CropRect {
  return {
    ...r,
    x: clamp(r.x, 0, Math.max(0, imgW - r.width)),
    y: clamp(r.y, 0, Math.max(0, imgH - r.height)),
  };
}

/** 이 비율 틀이 사진 안에 들어가는 가장 큰 높이 */
const maxHeight = (aspect: number, imgW: number, imgH: number) => Math.min(imgH, imgW / aspect);

/** 처음 틀 — 가운데, 사진 높이의 90% (폭이 넘치면 폭에 맞춤) */
export function initialSpineCrop(imgW: number, imgH: number, aspect: number): CropRect {
  const height = Math.min(imgH * SPINE_CROP_START_FRACTION, maxHeight(aspect, imgW, imgH));
  const width = height * aspect;
  return { x: (imgW - width) / 2, y: (imgH - height) / 2, width, height };
}

/** 끌어서 옮기기 — 사진 좌표(px) 만큼, 사진 밖으로는 못 나감 */
export function moveSpineCrop(
  r: CropRect,
  dx: number,
  dy: number,
  imgW: number,
  imgH: number,
): CropRect {
  return inside({ ...r, x: r.x + dx, y: r.y + dy }, imgW, imgH);
}

/** 크게 · 작게 — 가운데를 두고 factor 배, 비율 유지. 사진 높이 20% ~ 사진에 들어가는 최대 */
export function resizeSpineCrop(
  r: CropRect,
  factor: number,
  imgW: number,
  imgH: number,
  aspect: number,
): CropRect {
  const hi = maxHeight(aspect, imgW, imgH);
  const lo = Math.min(hi, imgH * SPINE_CROP_MIN_FRACTION);
  const height = clamp(r.height * factor, lo, hi);
  const width = height * aspect;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  return inside({ x: cx - width / 2, y: cy - height / 2, width, height }, imgW, imgH);
}

/** 잘라 낼 정수 사각형 (ImageManipulator crop) — 사진 안, 1px 이상 */
export function cropPixels(r: CropRect, imgW: number, imgH: number) {
  const originX = clamp(Math.round(r.x), 0, Math.max(0, imgW - 1));
  const originY = clamp(Math.round(r.y), 0, Math.max(0, imgH - 1));
  return {
    originX,
    originY,
    width: clamp(Math.round(r.width), 1, imgW - originX),
    height: clamp(Math.round(r.height), 1, imgH - originY),
  };
}

/** 올릴 크기 — 긴 변(세로) 900px 이하, 확대하지 않음 */
export const spinePhotoSize = (width: number, height: number) =>
  fitWithin(width, height, SPINE_PHOTO_MAX_SIDE);

/** 화면에 사진을 맞춰 그릴 배율 (contain) */
export function fitScale(imgW: number, imgH: number, boxW: number, boxH: number): number {
  if (imgW <= 0 || imgH <= 0 || boxW <= 0 || boxH <= 0) return 0;
  return Math.min(boxW / imgW, boxH / imgH);
}
