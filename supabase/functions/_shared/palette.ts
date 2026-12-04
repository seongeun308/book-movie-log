import { decode, Image } from 'npm:imagescript@1.3.0';

import { extractPalette } from './domain/palette.ts';

/** 표지 URL → 대표색. 이미지는 메모리에서만 쓰고 저장하지 않음 (§12 #11). 실패하면 null */
export async function paletteFromUrl(url: string | null): Promise<string[] | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const decoded = await decode(new Uint8Array(await res.arrayBuffer()));
    if (!(decoded instanceof Image)) return null;
    const small = decoded.width > 64 ? decoded.resize(64, Image.RESIZE_AUTO) : decoded;
    const colors = extractPalette({ data: small.bitmap, width: small.width, height: small.height });
    return colors.length ? colors : null;
  } catch (e) {
    console.warn('palette', url, e);
    return null;
  }
}
