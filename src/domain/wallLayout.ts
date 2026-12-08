/**
 * 10 포스터 벽 · W4 — 배치(정렬 그리드 · 살롱 스타일)와 평점 높은 작품 큰 액자 (PLANNING §4.5 P2, SCREENS 21).
 *
 * 두 단계로 나눔:
 * 1) packWall — 칸 단위 배치. 큰 액자는 2×2 칸, 나머지는 1칸. 읽는 순서(왼→오, 위→아래)로
 *    처음 들어가는 빈자리에 놓음(CSS grid `dense` 와 같은 방식) — 큰 액자 옆 빈칸을 뒤 작품이 채움.
 *    그다음 어떤 액자도 걸치지 않는 줄 경계에서 끊어 "띠"(1줄 또는 2줄 높이)로 나눔.
 *    띠 하나가 가상 목록(FlashList) 한 행 — 화면 밖 띠는 그리지 않고, 무한 스크롤도 띠 단위.
 * 2) placeWallBand — 띠 하나를 px 로. 정렬 그리드는 칸에 꽉 차게, 살롱은 작품마다 정해진
 *    크기(72 ~ 100%)와 칸 안 위치로 걸어 크기 · 높이가 섞인 벽. 같은 작품은 언제나 같은 모습
 *    (작품 id 해시로 정함 — 다시 그려도, 폭이 바뀌어도 비율이 같음).
 */
import { frameSize, type FrameSize } from './posterWall';
import type { WallLayout } from './decor';

// ───────────────────────── 큰 액자 기준 ─────────────────────────

/**
 * 큰 액자 기준 — 대표 평점 4.5 이상(별 다섯 개 중 4.5 · 5.0).
 * 기획 문서에는 "평점 높은 작품"만 있어 정함: 평점은 0.5 단위(§12 #8)라 위 두 단계가 "인생작" 구간이고,
 * 상위 N% 처럼 상대 기준으로 하면 새 작품을 기록할 때마다 다른 작품 액자 크기가 바뀌어 벽이 출렁임.
 */
export const BIG_FRAME_MIN_RATING = 4.5;

export function isBigFrame(item: { rating: number | null }): boolean {
  return item.rating !== null && item.rating >= BIG_FRAME_MIN_RATING;
}

// ───────────────────────── 1) 칸 배치 ─────────────────────────

export type WallSlot<T> = {
  item: T;
  /** 띠 안에서 열 · 줄 (0부터) */
  col: number;
  row: number;
  /** 1 = 한 칸, 2 = 큰 액자(2×2 칸) */
  span: 1 | 2;
};

export type WallBand<T> = {
  /** 띠 높이 (줄 수) — 큰 액자가 있으면 2 */
  units: number;
  /** 읽는 순서(줄 → 열) */
  slots: WallSlot<T>[];
};

/**
 * 한 묶음(연도)의 작품을 columns 열 벽에 배치해 띠로 나눔.
 * 큰 액자는 2열 이상일 때만(1열이면 모두 한 칸). 순서는 거의 그대로 — 큰 액자가 줄 끝에 안 들어가면
 * 다음 줄로 내려가고, 남은 빈칸은 뒤 작품이 채움.
 */
export function packWall<T>(
  items: readonly T[],
  columns: number,
  big: (item: T) => boolean = () => false,
): WallBand<T>[] {
  const cols = Math.max(1, Math.floor(columns));
  const taken: boolean[][] = [];
  const free = (r: number, c: number) => !taken[r]?.[c];
  const mark = (r: number, c: number) => {
    (taken[r] ??= Array<boolean>(cols).fill(false))[c] = true;
  };
  const placed: { item: T; col: number; row: number; span: 1 | 2 }[] = [];
  let first = 0; // 빈칸이 있는 첫 줄

  for (const item of items) {
    const span: 1 | 2 = cols >= 2 && big(item) ? 2 : 1;
    for (let r = first; ; r += 1) {
      let at = -1;
      for (let c = 0; c + span <= cols && at < 0; c += 1) {
        let ok = true;
        for (let dr = 0; dr < span && ok; dr += 1)
          for (let dc = 0; dc < span && ok; dc += 1) ok = free(r + dr, c + dc);
        if (ok) at = c;
      }
      if (at >= 0) {
        for (let dr = 0; dr < span; dr += 1)
          for (let dc = 0; dc < span; dc += 1) mark(r + dr, at + dc);
        placed.push({ item, col: at, row: r, span });
        break;
      }
    }
    while (taken[first] && taken[first].every(Boolean)) first += 1;
  }

  // 띠로 끊기 — 줄 r 과 r+1 을 함께 쓰는 액자(큰 액자)가 없으면 r 뒤에서 끊음
  const rowCount = placed.reduce((n, p) => Math.max(n, p.row + p.span), 0);
  const joined = Array<boolean>(rowCount).fill(false); // joined[r] = r 과 r+1 이 붙어 있음
  for (const p of placed) for (let r = p.row; r < p.row + p.span - 1; r += 1) joined[r] = true;

  const bands: WallBand<T>[] = [];
  let start = 0;
  for (let r = 0; r < rowCount; r += 1) {
    if (joined[r]) continue;
    const slots = placed
      .filter((p) => p.row >= start && p.row <= r)
      .map((p) => ({ ...p, row: p.row - start }))
      .sort((a, b) => a.row - b.row || a.col - b.col);
    bands.push({ units: r - start + 1, slots });
    start = r + 1;
  }
  return bands;
}

// ───────────────────────── 2) px 배치 ─────────────────────────

export type PlacedFrame<T> = {
  item: T;
  /** 띠 왼쪽 위 기준 px */
  x: number;
  y: number;
  size: FrameSize;
  big: boolean;
};

export type BandMetrics = {
  /** 한 칸 폭 */
  cell: number;
  /** 열 사이 간격 */
  gap: number;
  /** 액자 테두리 (decor FRAME_BORDER) */
  border: { ratio: number; min: number };
  layout: WallLayout;
};

/** 살롱 — 작은 액자 크기 범위(칸 폭 대비)와 큰 액자 범위 */
export const SALON_SCALE = { min: 0.72, max: 1 } as const;
export const SALON_BIG_SCALE = { min: 0.86, max: 1 } as const;

/** 문자열 → 0 이상 2^32 미만 (FNV-1a) */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 작품 id 로 정해지는 0 ~ 1 값 세 개 (크기 · 가로 위치 · 세로 위치) */
export function salonDraw(id: string): [number, number, number] {
  let s = hashId(id) || 1;
  const next = () => {
    // xorshift32
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
  return [next(), next(), next()];
}

/** 한 칸 · 큰 액자 치수와 2줄 띠 안 줄 간격 — 작은 액자 두 줄이 큰 액자 높이와 맞게 */
export function bandGrid({ cell, gap, border }: Pick<BandMetrics, 'cell' | 'gap' | 'border'>) {
  const unit = frameSize(cell, border.ratio, border.min);
  const big = frameSize(cell * 2 + gap, border.ratio, border.min);
  const rowGap = Math.max(gap, big.height - unit.height * 2);
  return { unit, big, rowGap };
}

/** 띠 높이 (px) */
export function bandHeight(units: number, m: Pick<BandMetrics, 'cell' | 'gap' | 'border'>) {
  const { unit, rowGap } = bandGrid(m);
  const n = Math.max(1, units);
  return unit.height * n + rowGap * (n - 1);
}

/**
 * 띠 하나의 액자 위치 · 크기. 정렬 그리드는 칸에 꽉 차게(큰 액자도 2×2 칸 그대로),
 * 살롱은 칸 안에서 작품마다 정해진 크기 · 위치. 어느 쪽이든 칸 밖으로 나가지 않음 → 띠끼리 겹치지 않음.
 */
export function placeWallBand<T extends { workId: string }>(
  band: WallBand<T>,
  m: BandMetrics,
): { height: number; frames: PlacedFrame<T>[] } {
  const { unit, rowGap } = bandGrid(m);
  const step = unit.height + rowGap;
  const frames = band.slots.map((s): PlacedFrame<T> => {
    const slotX = s.col * (m.cell + m.gap);
    const slotY = s.row * step;
    const slotW = s.span === 2 ? m.cell * 2 + m.gap : m.cell;
    const slotH = s.span === 2 ? step + unit.height : unit.height;
    const big = s.span === 2;
    if (m.layout !== 'salon') {
      return {
        item: s.item,
        x: slotX,
        y: slotY,
        size: frameSize(slotW, m.border.ratio, m.border.min),
        big,
      };
    }
    const [a, b, c] = salonDraw(s.item.workId);
    const range = big ? SALON_BIG_SCALE : SALON_SCALE;
    const scale = range.min + (range.max - range.min) * a;
    let size = frameSize(Math.round(slotW * scale), m.border.ratio, m.border.min);
    // 높이가 칸을 넘으면(드묾 — 반올림) 칸에 맞춰 줄임
    if (size.height > slotH) {
      size = frameSize(Math.floor((slotW * slotH) / size.height), m.border.ratio, m.border.min);
    }
    return {
      item: s.item,
      x: slotX + Math.round((slotW - size.width) * b),
      y: slotY + Math.round((slotH - size.height) * c),
      size,
      big,
    };
  });
  return { height: bandHeight(band.units, m), frames };
}
