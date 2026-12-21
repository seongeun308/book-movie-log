import { describe, expect, it } from 'vitest';

import {
  boxesFromProbMap,
  ctcDecode,
  detInputSize,
  detTensor,
  recInputWidth,
  recResizeWidth,
  recTensor,
  scaleBox,
  toOcrResult,
} from './paddleOcr';

describe('detInputSize', () => {
  it('긴 변을 960 에, 두 변을 32 배수로', () => {
    expect(detInputSize(1600, 1200)).toEqual({ width: 960, height: 736 });
    expect(detInputSize(1200, 1600)).toEqual({ width: 736, height: 960 });
  });

  it('작은 사진은 키우고, 아주 가는 변도 최소 32', () => {
    expect(detInputSize(480, 360)).toEqual({ width: 960, height: 736 });
    expect(detInputSize(4000, 50)).toEqual({ width: 960, height: 32 });
  });
});

describe('detTensor', () => {
  it('BGR 순서로 채널을 나누고 mean · std 로 정규화', () => {
    // 픽셀 1개: R=255 G=0 B=0
    const out = detTensor({ width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) });
    expect(out[0]).toBeCloseTo((0 - 0.485) / 0.229); // B
    expect(out[1]).toBeCloseTo((0 - 0.456) / 0.224); // G
    expect(out[2]).toBeCloseTo((1 - 0.406) / 0.225); // R
  });
});

describe('boxesFromProbMap', () => {
  const map = (w: number, h: number, fill: (x: number, y: number) => number) => {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = fill(x, y);
    return out;
  };

  it('줄마다 상자 하나, 위아래로 떨어진 두 줄은 따로', () => {
    const prob = map(40, 20, (x, y) => (x >= 5 && x < 35 && ((y >= 2 && y < 6) || (y >= 12 && y < 16)) ? 0.9 : 0));
    const boxes = boxesFromProbMap(prob, 40, 20);
    expect(boxes).toHaveLength(2);
    expect(boxes[0]!.score).toBeCloseTo(0.9);
  });

  it('넓이 × 1.5 / 둘레만큼 사방으로 넓힘', () => {
    // 30 × 4 덩어리 → d = 120 × 1.5 / 68 ≈ 2.65
    const prob = map(40, 20, (x, y) => (x >= 5 && x < 35 && y >= 8 && y < 12 ? 0.9 : 0));
    const [b] = boxesFromProbMap(prob, 40, 20);
    const d = (30 * 4 * 1.5) / 68;
    expect(b!.x).toBeCloseTo(5 - d);
    expect(b!.y).toBeCloseTo(8 - d);
    expect(b!.w).toBeCloseTo(30 + 2 * d);
    expect(b!.h).toBeCloseTo(4 + 2 * d);
  });

  it('사진 밖으로는 넓히지 않음', () => {
    const prob = map(10, 10, (x, y) => (y < 4 ? 0.9 : 0));
    const [b] = boxesFromProbMap(prob, 10, 10);
    expect(b!.x).toBe(0);
    expect(b!.y).toBe(0);
    expect(b!.x + b!.w).toBe(10);
  });

  it('평균 확률이 낮거나 너무 작은 덩어리는 버림', () => {
    const faint = map(40, 20, (x, y) => (x >= 5 && x < 35 && y >= 8 && y < 12 ? 0.5 : 0));
    expect(boxesFromProbMap(faint, 40, 20)).toEqual([]);
    const dot = map(40, 20, (x, y) => (x >= 5 && x < 7 && y >= 8 && y < 10 ? 0.9 : 0));
    expect(boxesFromProbMap(dot, 40, 20)).toEqual([]);
  });
});

describe('scaleBox', () => {
  it('지도 px → 원본 px', () => {
    expect(scaleBox({ x: 10, y: 20, w: 30, h: 4 }, 2, 0.5)).toEqual({ x: 20, y: 10, w: 60, h: 2 });
  });
});

describe('인식 입력', () => {
  it('높이 48 로 비율을 맞춘 폭, 1 ~ 3200', () => {
    expect(recResizeWidth(300, 30)).toBe(480);
    expect(recResizeWidth(1, 300)).toBe(1);
    expect(recResizeWidth(100_000, 10)).toBe(3200);
  });

  it('입력 폭은 최소 320', () => {
    expect(recInputWidth(100)).toBe(320);
    expect(recInputWidth(480)).toBe(480);
  });

  it('BGR · (v/255 − 0.5)/0.5, 남는 오른쪽은 0', () => {
    // 1 × 1 픽셀 R=255 G=0 B=0 을 폭 2 입력에
    const out = recTensor({ width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) }, 2);
    expect(Array.from(out)).toEqual([-1, 0, -1, 0, 1, 0]);
  });
});

describe('ctcDecode', () => {
  const dict = ['가', '나', '다'];
  /** 칸마다 고를 class 와 그 확률 → [T, C] 확률표 (C = blank + 3 + 띄어쓰기) */
  const table = (picks: [number, number][]) => {
    const C = dict.length + 2;
    const out = new Float32Array(picks.length * C);
    picks.forEach(([c, p], t) => {
      out.fill((1 - p) / (C - 1), t * C, (t + 1) * C);
      out[t * C + c] = p;
    });
    return { out, T: picks.length, C };
  };

  it('이어지는 같은 글자는 하나로, 빈칸은 버림, 빈칸 뒤 같은 글자는 다시', () => {
    const { out, T, C } = table([
      [1, 0.9],
      [1, 0.9],
      [0, 0.9],
      [1, 0.8],
      [2, 0.7],
    ]);
    const r = ctcDecode(out, T, C, dict);
    expect(r.text).toBe('가가나');
    expect(r.score).toBeCloseTo((0.9 + 0.8 + 0.7) / 3);
  });

  it('마지막 class 는 띄어쓰기, 앞뒤 공백은 지움', () => {
    const { out, T, C } = table([
      [4, 0.9],
      [1, 0.9],
      [4, 0.9],
      [3, 0.9],
    ]);
    expect(ctcDecode(out, T, C, dict).text).toBe('가 다');
  });

  it('자모로 나오면 NFC 로 합침', () => {
    const jamo = ['ᄀ', 'ᅡ'];
    const C = jamo.length + 2;
    const out = new Float32Array(2 * C);
    out[1] = 1;
    out[C + 2] = 1;
    expect(ctcDecode(out, 2, C, jamo).text).toBe('가');
  });

  it('글자가 없으면 점수 0', () => {
    const { out, T, C } = table([[0, 0.9]]);
    expect(ctcDecode(out, T, C, dict)).toEqual({ text: '', score: 0 });
  });
});

describe('toOcrResult', () => {
  it('확신이 낮은 줄은 빼고, 비율 상자로, 읽는 순서로', () => {
    const r = toOcrResult(
      [
        { text: '둘째 줄', score: 0.9, box: { x: 100, y: 400, w: 800, h: 40 } },
        { text: '흐릿함', score: 0.3, box: { x: 100, y: 500, w: 800, h: 40 } },
        { text: '첫 줄', score: 0.95, box: { x: 100, y: 100, w: 800, h: 40 } },
      ],
      1000,
      2000,
    );
    expect(r.width).toBe(1000);
    expect(r.lines.map((l) => l.text)).toEqual(['첫 줄', '둘째 줄']);
    expect(r.lines[0]!.box).toEqual({ x: 0.1, y: 0.05, w: 0.8, h: 0.02 });
  });
});
