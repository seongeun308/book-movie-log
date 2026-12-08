import { describe, expect, it } from 'vitest';

import { SHELF_SCALE_MOBILE, spineSize, toShelfBook, type SpineInfo } from './shelf';
import {
  cropPixels,
  fitScale,
  initialSpineCrop,
  moveSpineCrop,
  resizeSpineCrop,
  SPINE_PHOTO_MAX_SIDE,
  spinePhotoAspect,
  spinePhotoSize,
} from './spinePhoto';

const spine = (over: Partial<SpineInfo> = {}): SpineInfo => ({
  heightMm: 225,
  thicknessMm: null,
  pageCount: 300,
  editionColor: null,
  overrideColor: null,
  ...over,
});

describe('책등 비율', () => {
  it('책장에 그려지는 책등과 같은 비율 (늘이거나 눌리지 않게)', () => {
    const s = spine();
    const { width, height } = spineSize(s, SHELF_SCALE_MOBILE);
    expect(spinePhotoAspect(s)).toBeCloseTo(width / height, 6);
    // 두꺼운 책일수록 넓게
    expect(spinePhotoAspect(spine({ pageCount: 600 }))).toBeGreaterThan(spinePhotoAspect(s));
    // 판본 정보가 없어도 기본 책등 비율
    expect(spinePhotoAspect(null)).toBeGreaterThan(0);
  });
});

describe('고르는 틀', () => {
  const W = 3000;
  const H = 4000;
  const a = 0.15;

  it('처음엔 가운데, 사진 높이의 90%', () => {
    const r = initialSpineCrop(W, H, a);
    expect(r.height).toBeCloseTo(3600);
    expect(r.width).toBeCloseTo(540);
    expect(r.x + r.width / 2).toBeCloseTo(W / 2);
    expect(r.y + r.height / 2).toBeCloseTo(H / 2);
  });

  it('가로로 긴 사진은 폭에 맞춤', () => {
    const r = initialSpineCrop(400, 300, 2);
    expect(r.width).toBeLessThanOrEqual(400);
    expect(r.height).toBeLessThanOrEqual(300);
    expect(r.width / r.height).toBeCloseTo(2);
  });

  it('옮겨도 사진 밖으로 나가지 않음', () => {
    const r = initialSpineCrop(W, H, a);
    const left = moveSpineCrop(r, -99999, 0, W, H);
    expect(left.x).toBe(0);
    const right = moveSpineCrop(r, 99999, 99999, W, H);
    expect(right.x + right.width).toBeCloseTo(W);
    expect(right.y + right.height).toBeCloseTo(H);
    expect(right.width).toBe(r.width);
  });

  it('크기를 바꿔도 비율 유지, 최소 20% · 최대 사진 안', () => {
    const r = initialSpineCrop(W, H, a);
    const small = resizeSpineCrop(r, 0.01, W, H, a);
    expect(small.height).toBeCloseTo(H * 0.2);
    expect(small.width / small.height).toBeCloseTo(a);
    const big = resizeSpineCrop(r, 100, W, H, a);
    expect(big.height).toBeCloseTo(H);
    expect(big.y).toBeCloseTo(0);
    // 가운데 유지
    const mid = resizeSpineCrop(r, 0.8, W, H, a);
    expect(mid.x + mid.width / 2).toBeCloseTo(r.x + r.width / 2);
  });

  it('자를 픽셀은 정수, 사진 안', () => {
    const p = cropPixels({ x: 10.6, y: -3, width: 99.4, height: 5000 }, 100, 4000);
    expect(p).toEqual({ originX: 11, originY: 0, width: 89, height: 4000 });
  });
});

describe('크기', () => {
  it('세로 900px 이하로 줄이고, 작은 사진은 그대로', () => {
    expect(spinePhotoSize(540, 3600)).toEqual({ width: 135, height: SPINE_PHOTO_MAX_SIDE });
    expect(spinePhotoSize(60, 400)).toEqual({ width: 60, height: 400 });
  });

  it('화면 맞춤 배율', () => {
    expect(fitScale(3000, 4000, 300, 600)).toBeCloseTo(0.1);
    expect(fitScale(0, 4000, 300, 600)).toBe(0);
  });
});

describe('책장에 그리기', () => {
  const base = { workId: 'w', palette: ['#1F2A44'], genres: [], status: 'done' as const };

  it('사진 URL 이 있으면 사진, 없으면(오프라인 · 서명 실패) 색', () => {
    const withPhoto = toShelfBook(
      { ...base, spine: spine({ photoUrl: 'https://x/s.jpg', photoCacheKey: 'u/p.jpg' }) },
      SHELF_SCALE_MOBILE,
    );
    expect(withPhoto.photo).toEqual({ uri: 'https://x/s.jpg', cacheKey: 'u/p.jpg' });
    // 색은 그대로 계산 (요약 카드 · 쌓아보기 · 사진을 못 받을 때)
    expect(withPhoto.color).toBe('#1F2A44');
    const offline = toShelfBook({ ...base, spine: spine({ photoUrl: null }) }, SHELF_SCALE_MOBILE);
    expect(offline.photo).toBeNull();
  });
});
