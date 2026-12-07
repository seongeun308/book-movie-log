import { describe, expect, it } from 'vitest';

import {
  detectPageNumber,
  inRange,
  joinLines,
  lineAtPoint,
  lineRange,
  linesFromVision,
  orderLines,
  rangeText,
  selectableLines,
  type OcrLine,
} from './ocr';

const line = (text: string, y: number, x = 0.1, w = 0.8, h = 0.03): OcrLine => ({
  text,
  box: { x, y, w, h },
});

describe('orderLines', () => {
  it('위에서 아래로, 같은 높이면 왼쪽부터', () => {
    const out = orderLines([
      line('셋째', 0.5),
      line('오른쪽', 0.2, 0.55, 0.3),
      line('왼쪽', 0.205, 0.1, 0.3),
      line('첫째', 0.1),
    ]);
    expect(out.map((l) => l.text)).toEqual(['첫째', '왼쪽', '오른쪽', '셋째']);
  });

  it('빈 줄은 빼고 앞뒤 공백을 지움', () => {
    expect(orderLines([line('  가  ', 0.1), line('   ', 0.2)]).map((l) => l.text)).toEqual(['가']);
  });
});

describe('detectPageNumber', () => {
  it('아래 끝의 숫자만 있는 줄', () => {
    const lines = [line('본문 첫 줄', 0.2), line('본문 1984년', 0.3), line('123', 0.93, 0.45, 0.1)];
    expect(detectPageNumber(lines)).toEqual({ page: 123, index: 2 });
  });

  it('위 끝 · 장식 기호가 붙은 번호', () => {
    expect(detectPageNumber([line('— 45 —', 0.02), line('본문', 0.3)])).toEqual({
      page: 45,
      index: 0,
    });
  });

  it('본문 가운데의 숫자는 쪽 번호가 아님', () => {
    expect(detectPageNumber([line('2026', 0.5), line('본문', 0.6)])).toBeNull();
  });

  it('펼친 두 쪽이면 같은 높이에서 작은 번호', () => {
    const lines = [line('본문', 0.3), line('201', 0.94, 0.1, 0.05), line('200', 0.94, 0.8, 0.05)];
    expect(detectPageNumber(lines)?.page).toBe(200);
  });

  it('쪽 번호 줄은 고를 수 있는 줄에서 빠짐', () => {
    const lines = [line('본문', 0.3), line('12', 0.95)];
    expect(selectableLines(lines).map((l) => l.text)).toEqual(['본문']);
    expect(selectableLines([line('본문', 0.3)])).toHaveLength(1);
  });
});

describe('lineAtPoint · lineRange', () => {
  const lines = [line('하나', 0.1), line('둘', 0.2), line('셋', 0.3)];

  it('상자 안이면 그 줄, 줄 사이면 가까운 줄', () => {
    expect(lineAtPoint(lines, 0.5, 0.21)).toBe(1);
    expect(lineAtPoint(lines, 0.5, 0.175)).toBe(1);
    expect(lineAtPoint(lines, 0.5, 0.9)).toBe(2);
    expect(lineAtPoint(lines, 0.5, 0)).toBe(0);
    expect(lineAtPoint([], 0.5, 0.5)).toBe(-1);
  });

  it('위로 끌어도 범위는 작은 번호부터', () => {
    expect(lineRange(2, 0)).toEqual({ start: 0, end: 2 });
    expect(inRange({ start: 0, end: 1 }, 1)).toBe(true);
    expect(inRange({ start: 0, end: 1 }, 2)).toBe(false);
    expect(inRange(null, 0)).toBe(false);
  });

  it('범위의 줄을 한 문장으로', () => {
    expect(rangeText(lines, { start: 0, end: 1 })).toBe('하나 둘');
    expect(rangeText(lines, null)).toBe('');
  });
});

describe('joinLines', () => {
  it('줄바꿈은 띄어쓰기로', () => {
    expect(joinLines(['우리는 모두', '  별에서 왔다.'])).toBe('우리는 모두 별에서 왔다.');
  });
  it('영어 낱말 줄 끝 하이픈은 붙임, 한글 줄 끝 하이픈은 둠', () => {
    expect(joinLines(['an exam-', 'ple'])).toBe('an example');
    expect(joinLines(['Jean-', 'Paul'])).toBe('Jean- Paul');
    expect(joinLines(['가-', '나'])).toBe('가- 나');
  });
});

describe('linesFromVision', () => {
  const sym = (text: string, br?: string) => ({
    text,
    ...(br ? { property: { detectedBreak: { type: br } } } : {}),
  });
  const word = (x0: number, y0: number, x1: number, y1: number, symbols: object[]) => ({
    boundingBox: {
      vertices: [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ],
    },
    symbols,
  });

  it('낱말을 줄로 묶고 상자를 0~1 로', () => {
    const res = {
      responses: [
        {
          fullTextAnnotation: {
            pages: [
              {
                width: 1000,
                height: 2000,
                blocks: [
                  {
                    paragraphs: [
                      {
                        words: [
                          word(100, 200, 200, 240, [sym('별'), sym('을', 'SPACE')]),
                          word(220, 200, 400, 240, [sym('보', ''), sym('다', 'EOL_SURE_SPACE')]),
                          word(100, 300, 300, 340, [sym('exam', ''), sym('', 'HYPHEN')]),
                          word(100, 400, 200, 440, [sym('ple', 'LINE_BREAK')]),
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    };
    const out = linesFromVision(res)!;
    expect(out.width).toBe(1000);
    expect(out.lines.map((l) => l.text)).toEqual(['별을 보다', 'exam-', 'ple']);
    expect(out.lines[0]!.box).toEqual({ x: 0.1, y: 0.1, w: 0.3, h: 0.02 });
    expect(joinLines(out.lines.slice(1).map((l) => l.text))).toBe('example');
  });

  it('글자가 없으면 빈 목록, 오류면 null', () => {
    expect(linesFromVision({ responses: [{}] })).toEqual({ width: 0, height: 0, lines: [] });
    expect(linesFromVision({ responses: [{ error: { code: 3 } }] })).toBeNull();
    expect(linesFromVision(null)).toBeNull();
  });
});
