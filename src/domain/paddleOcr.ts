/**
 * W18 웹 문장 남기기 — 브라우저 안 글자 인식(PaddleOCR PP-OCRv5) 앞뒤 처리 규칙.
 * 모델: 감지 PP-OCRv5_mobile_det · 인식 korean_PP-OCRv5_mobile_rec (public/ocr/models, Apache-2.0).
 * 모델 실행(onnxruntime-web)과 캔버스는 repositories/ocr.web.ts — 여기는 픽셀 배열 · 텐서 · 숫자만 다룸.
 * 값은 각 모델의 inference.yml(PaddleOCR 공식 설정)을 그대로 옮김.
 */

import { orderLines, type OcrLine, type OcrResult } from './ocr';

/** RGBA 픽셀 (캔버스 ImageData 와 같은 모양) */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };
/** 픽셀 좌표 상자 */
export type PixelBox = { x: number; y: number; w: number; h: number };
export type ScoredBox = PixelBox & { score: number };

/** 인식 기준 사진의 긴 변 (px) — 큰 사진은 이 크기로 줄여 자르고 읽음 */
export const OCR_IMAGE_MAX_SIDE = 1600;

// ───────────────────────── 감지 (DB) ─────────────────────────

/** DetResizeForTest resize_long */
export const DET_LONG_SIDE = 960;
/** DBPostProcess */
export const DET_THRESH = 0.3;
export const DET_BOX_THRESH = 0.6;
export const DET_UNCLIP_RATIO = 1.5;
/** 이보다 작은 상자는 버림 (감지 지도 px) */
const DET_MIN_SIDE = 3;
const DET_MEAN = [0.485, 0.456, 0.406];
const DET_STD = [0.229, 0.224, 0.225];

/** 감지 입력 크기 — 긴 변을 960 에 맞추고 두 변을 32 의 배수로 (최소 32) */
export function detInputSize(width: number, height: number): { width: number; height: number } {
  const scale = DET_LONG_SIDE / Math.max(width, height);
  const round32 = (v: number) => Math.max(32, Math.round((v * scale) / 32) * 32);
  return { width: round32(width), height: round32(height) };
}

/**
 * 감지 입력 텐서 [1,3,H,W] — 채널은 BGR 순서(Paddle DecodeImage img_mode BGR),
 * 채널마다 (v/255 − mean)/std. mean · std 는 채널 순서 그대로 적용.
 */
export function detTensor(px: Pixels): Float32Array {
  const { width, height, data } = px;
  const plane = width * height;
  const out = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    const r = data[i * 4]! / 255;
    const g = data[i * 4 + 1]! / 255;
    const b = data[i * 4 + 2]! / 255;
    out[i] = (b - DET_MEAN[0]!) / DET_STD[0]!;
    out[plane + i] = (g - DET_MEAN[1]!) / DET_STD[1]!;
    out[2 * plane + i] = (r - DET_MEAN[2]!) / DET_STD[2]!;
  }
  return out;
}

/**
 * 감지 확률 지도 → 글자 줄 상자 (지도 px 기준).
 * 문턱(0.3)을 넘는 칸을 4방향으로 이은 덩어리마다 감싸는 상자를 만들고,
 * 덩어리 평균 확률이 0.6 미만이거나 너무 작으면 버림. 남은 상자는 DB 방식대로 넓힘(unclip):
 * 넓이 × 1.5 / 둘레 만큼 사방으로.
 * 책 본문은 거의 수평이라 회전 상자 대신 축 정렬 상자를 씀.
 */
export function boxesFromProbMap(prob: ArrayLike<number>, width: number, height: number): ScoredBox[] {
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const boxes: ScoredBox[] = [];
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || prob[start]! <= DET_THRESH) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let x0 = width;
    let y0 = height;
    let x1 = -1;
    let y1 = -1;
    let sum = 0;
    let count = 0;
    while (top > 0) {
      const i = stack[--top]!;
      const x = i % width;
      const y = (i - x) / width;
      sum += prob[i]!;
      count++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const visit = (j: number) => {
        if (!seen[j] && prob[j]! > DET_THRESH) {
          seen[j] = 1;
          stack[top++] = j;
        }
      };
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (y > 0) visit(i - width);
      if (y < height - 1) visit(i + width);
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const score = sum / count;
    if (Math.min(w, h) < DET_MIN_SIDE || score < DET_BOX_THRESH) continue;
    const d = (w * h * DET_UNCLIP_RATIO) / (2 * (w + h));
    const ux0 = Math.max(0, x0 - d);
    const uy0 = Math.max(0, y0 - d);
    const ux1 = Math.min(width, x1 + 1 + d);
    const uy1 = Math.min(height, y1 + 1 + d);
    boxes.push({ x: ux0, y: uy0, w: ux1 - ux0, h: uy1 - uy0, score });
  }
  return boxes;
}

/** 감지 지도 상자 → 원본 사진 px 상자 */
export function scaleBox(box: PixelBox, sx: number, sy: number): PixelBox {
  return { x: box.x * sx, y: box.y * sy, w: box.w * sx, h: box.h * sy };
}

// ───────────────────────── 인식 (CTC) ─────────────────────────

/** RecResizeImg image_shape [3, 48, 320] */
export const REC_HEIGHT = 48;
export const REC_MIN_WIDTH = 320;
/** 아주 긴 줄도 이 폭까지만 (Paddle 동적 크기 상한) */
export const REC_MAX_WIDTH = 3200;
/** CTCLabelDecode 기본 drop_score — 이보다 확신이 낮은 줄은 버림 */
export const REC_DROP_SCORE = 0.5;

/** 줄 상자를 높이 48 로 맞춘 폭 (비율 유지, 1 이상 · 상한 3200) */
export function recResizeWidth(boxWidth: number, boxHeight: number): number {
  return Math.min(REC_MAX_WIDTH, Math.max(1, Math.ceil((REC_HEIGHT * boxWidth) / boxHeight)));
}

/** 인식 입력 폭 — 최소 320, 남는 오른쪽은 0 으로 채움 */
export function recInputWidth(resizedWidth: number): number {
  return Math.max(REC_MIN_WIDTH, resizedWidth);
}

/**
 * 인식 입력 텐서 [1,3,48,inputWidth] — 높이 48 로 줄인 줄 그림을 왼쪽에 두고 나머지는 0.
 * 채널 BGR, (v/255 − 0.5)/0.5.
 */
export function recTensor(px: Pixels, inputWidth: number): Float32Array {
  const { width, height, data } = px;
  const plane = inputWidth * height;
  const out = new Float32Array(3 * plane);
  const w = Math.min(width, inputWidth);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < w; x++) {
      const s = (y * width + x) * 4;
      const t = y * inputWidth + x;
      out[t] = data[s + 2]! / 127.5 - 1;
      out[plane + t] = data[s + 1]! / 127.5 - 1;
      out[2 * plane + t] = data[s]! / 127.5 - 1;
    }
  }
  return out;
}

/**
 * CTC 출력 [T, C] (각 칸은 확률) → 글자. 0 = 빈칸(blank), 1..dict.length = 사전 글자,
 * dict.length + 1 = 띄어쓰기. 칸마다 가장 큰 값을 고르고, 같은 글자가 이어지면 하나로, 빈칸은 버림.
 * score = 남은 글자 확률의 평균 (글자가 없으면 0). 자모로 나온 한글은 NFC 로 합침.
 */
export function ctcDecode(
  probs: ArrayLike<number>,
  steps: number,
  classes: number,
  dict: readonly string[],
): { text: string; score: number } {
  let text = '';
  let sum = 0;
  let count = 0;
  let prev = -1;
  for (let t = 0; t < steps; t++) {
    let best = 0;
    let bestP = -Infinity;
    const base = t * classes;
    for (let c = 0; c < classes; c++) {
      const p = probs[base + c]!;
      if (p > bestP) {
        bestP = p;
        best = c;
      }
    }
    if (best !== 0 && best !== prev) {
      text += best <= dict.length ? dict[best - 1] : ' ';
      sum += bestP;
      count++;
    }
    prev = best;
  }
  return { text: text.normalize('NFC').replace(/\s+/g, ' ').trim(), score: count ? sum / count : 0 };
}

// ───────────────────────── 결과 ─────────────────────────

export type RecognizedLine = { text: string; score: number; box: PixelBox };

/**
 * 인식한 줄(원본 px 상자) → OcrResult. 확신이 낮거나(0.5 미만) 빈 줄은 빼고,
 * 상자는 사진 크기에 대한 0~1 비율로, 줄은 읽는 순서로.
 */
export function toOcrResult(
  lines: readonly RecognizedLine[],
  width: number,
  height: number,
): OcrResult {
  const kept: OcrLine[] = lines
    .filter((l) => l.score >= REC_DROP_SCORE && l.text.trim())
    .map((l) => ({
      text: l.text,
      box: { x: l.box.x / width, y: l.box.y / height, w: l.box.w / width, h: l.box.h / height },
    }));
  return { width, height, lines: orderLines(kept) };
}
