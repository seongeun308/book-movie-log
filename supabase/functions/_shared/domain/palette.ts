// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 표지·포스터 대표색 2~4개 (PLANNING §12 #11) — 책등·기본 표지·내보내기 배경에 씀.
 * 이미지는 저장하지 않고 색만 뽑아 둠. import 없는 순수 파일 (Edge Function 에 복사됨).
 *
 * 방식: 픽셀을 건너뛰며 표본을 뽑아 채널당 4비트(4096칸)로 양자화 → 많이 나온 칸부터,
 * 이미 고른 색과 너무 비슷하면 건너뜀. 각 칸은 실제 픽셀 평균색으로 돌려줌.
 */

export type Rgba = { data: ArrayLike<number>; width: number; height: number };

const MIN_DISTANCE = 48; // RGB 거리 — 이보다 가까우면 같은 색으로 봄

export function extractPalette(img: Rgba, maxColors = 4, maxSamples = 4096): string[] {
  const { data, width, height } = img;
  const total = width * height;
  if (!total) return [];
  const step = Math.max(1, Math.floor(total / maxSamples));

  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let p = 0; p < total; p += step) {
    const i = p * 4;
    if (data[i + 3] < 128) continue; // 투명
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const s = buckets.get(key);
    if (s) {
      s.n++;
      s.r += r;
      s.g += g;
      s.b += b;
    } else buckets.set(key, { n: 1, r, g, b });
  }

  const ranked = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((s) => [s.r / s.n, s.g / s.n, s.b / s.n] as const);

  const picked: (readonly [number, number, number])[] = [];
  for (const c of ranked) {
    if (picked.length >= maxColors) break;
    if (picked.every((p) => distance(p, c) >= MIN_DISTANCE)) picked.push(c);
  }
  return picked.map(toHex);
}

function distance(a: readonly number[], b: readonly number[]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function toHex(c: readonly number[]): string {
  return `#${c
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}
