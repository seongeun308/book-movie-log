// eslint-disable-next-line import/namespace -- 타입만 씀 (실행기는 public/ocr/ort 에서 받음)
import type * as Ort from 'onnxruntime-web';

import { fitWithin } from '@/domain/cover';
import { OCR_UNAVAILABLE_MESSAGE, type OcrResult } from '@/domain/ocr';
import {
  boxesFromProbMap,
  ctcDecode,
  detInputSize,
  detTensor,
  OCR_IMAGE_MAX_SIDE,
  recInputWidth,
  recResizeWidth,
  recTensor,
  REC_HEIGHT,
  scaleBox,
  toOcrResult,
  type PixelBox,
  type RecognizedLine,
} from '@/domain/paddleOcr';

import { ApiError } from './errors';
import type { OcrAvailability, OcrPhoto } from './ocr';

/**
 * W18 웹 — 브라우저 안 글자 인식 (PaddleOCR PP-OCRv5 · onnxruntime-web). 사진은 브라우저 밖으로 나가지 않음.
 * 실행기(onnxruntime-web)와 모델은 public/ocr 에서 처음 쓸 때만 받음 — 앱 번들에는 들어가지 않음.
 *   /ocr/ort/   ort.wasm.min.js · ort-wasm-simd-threaded.{mjs,wasm} (postinstall 이 node_modules 에서 복사)
 *   /ocr/models det.onnx · rec.onnx · rec-dict.json (PaddlePaddle 공식 ONNX, public/ocr/models/NOTICE.md)
 * 앞뒤 처리 규칙은 domain/paddleOcr.ts. 실행기를 못 불러오면 'ocr_disabled' → 화면은 "직접 입력"으로.
 */
export type { OcrAvailability, OcrPhoto };

const ORT_BASE = '/ocr/ort/';
const MODEL_BASE = '/ocr/models/';

type Engine = { ort: typeof Ort; det: Ort.InferenceSession; rec: Ort.InferenceSession; dict: string[] };

let engine: Promise<Engine> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`load ${src}`));
    document.head.appendChild(el);
  });
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${url} ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** 실행기 · 모델 · 사전을 한 번만 받아 둠 (실패하면 다음에 다시 시도) */
function loadEngine(): Promise<Engine> {
  engine ??= (async () => {
    const w = window as unknown as { ort?: typeof Ort };
    if (!w.ort) await loadScript(`${ORT_BASE}ort.wasm.min.js`);
    const ort = w.ort;
    if (!ort) throw new Error('onnxruntime-web 없음');
    ort.env.wasm.wasmPaths = ORT_BASE;
    // 여러 스레드는 cross-origin isolation 이 필요 — 어디에 올려도 되게 한 스레드
    ort.env.wasm.numThreads = 1;
    ort.env.logLevel = 'error';
    // 3 = error — 모델 최적화 중 "쓰지 않는 initializer 제거" 경고가 콘솔 오류로 쌓이지 않게
    const options: Ort.InferenceSession.SessionOptions = { logSeverityLevel: 3 };
    const [det, rec, dict] = await Promise.all([
      fetchBytes(`${MODEL_BASE}det.onnx`).then((b) => ort.InferenceSession.create(b, options)),
      fetchBytes(`${MODEL_BASE}rec.onnx`).then((b) => ort.InferenceSession.create(b, options)),
      fetch(`${MODEL_BASE}rec-dict.json`).then((r) => r.json() as Promise<string[]>),
    ]);
    return { ort, det, rec, dict };
  })().catch((e: unknown) => {
    engine = null;
    throw e;
  });
  return engine;
}

/** WebAssembly 가 없는 브라우저는 처음부터 "직접 입력" */
export function ocrAvailability(): OcrAvailability {
  return typeof WebAssembly === 'object' && typeof document !== 'undefined' ? 'ready' : 'unsupported';
}

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = uri;
  });
}

function canvas(width: number, height: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** 원본에서 상자를 잘라 w × h 로 그린 픽셀 */
function pixels(src: CanvasImageSource, box: PixelBox, width: number, height: number): ImageData {
  const ctx = canvas(width, height);
  ctx.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

export async function recognizePhoto(photo: OcrPhoto): Promise<OcrResult> {
  let e: Engine;
  try {
    e = await loadEngine();
  } catch (err) {
    console.warn('ocr engine', err);
    throw new ApiError('ocr_disabled', OCR_UNAVAILABLE_MESSAGE.ocr_disabled);
  }
  try {
    // 방향은 브라우저가 EXIF 대로 그려 줌 — 긴 변 1,600px 로 줄인 사진을 기준으로
    const img = await loadImage(photo.uri);
    const size = fitWithin(img.naturalWidth, img.naturalHeight, OCR_IMAGE_MAX_SIDE);
    const source = canvas(size.width, size.height);
    source.drawImage(img, 0, 0, size.width, size.height);
    const src = source.canvas;
    const whole = { x: 0, y: 0, w: size.width, h: size.height };

    const ds = detInputSize(size.width, size.height);
    const detOut = await e.det.run({
      [e.det.inputNames[0]!]: new e.ort.Tensor('float32', detTensor(pixels(src, whole, ds.width, ds.height)), [
        1,
        3,
        ds.height,
        ds.width,
      ]),
    });
    const prob = detOut[e.det.outputNames[0]!]!.data as Float32Array;
    const boxes = boxesFromProbMap(prob, ds.width, ds.height).map((b) =>
      scaleBox(b, size.width / ds.width, size.height / ds.height),
    );

    const lines: RecognizedLine[] = [];
    for (const box of boxes) {
      const rw = recResizeWidth(box.w, box.h);
      const iw = recInputWidth(rw);
      const out = await e.rec.run({
        [e.rec.inputNames[0]!]: new e.ort.Tensor('float32', recTensor(pixels(src, box, rw, REC_HEIGHT), iw), [
          1,
          3,
          REC_HEIGHT,
          iw,
        ]),
      });
      const t = out[e.rec.outputNames[0]!]!;
      lines.push({ ...ctcDecode(t.data as Float32Array, t.dims[1]!, t.dims[2]!, e.dict), box });
    }
    return toOcrResult(lines, size.width, size.height);
  } catch (err) {
    console.warn('ocr', err);
    throw new ApiError('ocr_failed', OCR_UNAVAILABLE_MESSAGE.ocr_failed);
  }
}
