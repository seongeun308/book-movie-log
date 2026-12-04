import jpeg from 'npm:jpeg-js@0.4.4';

import { extractPalette } from './domain/palette.ts';

/**
 * 표지 URL → 대표색. 이미지는 메모리에서만 쓰고 저장하지 않음 (§12 #11). 실패하면 null.
 * 디코더는 순수 JS 인 jpeg-js (imagescript 는 Edge Runtime 에서 동작하지 않음).
 * 포스터(TMDB)·표지(카카오·국중도)는 JPEG — 다른 형식이면 대표색 없이 저장.
 */
export async function paletteFromUrl(url: string | null): Promise<string[] | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return null; // JPEG 아님
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 64 });
    const colors = extractPalette({ data: img.data, width: img.width, height: img.height });
    return colors.length ? colors : null;
  } catch (e) {
    console.warn('palette failed', url, e);
    return null;
  }
}
