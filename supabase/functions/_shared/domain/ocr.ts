// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 13 문장 발췌 · W18 — 글자 인식 결과(줄)를 다루는 규칙. PLANNING §4.9 OCR 흐름 / SCREENS 13 · W18.
 * iOS(기기 내 Vision) · 웹(Google Cloud Vision, Edge Function `ocr`) 모두 같은 모양(OcrResult)으로 맞춤.
 * Edge Function 이 같이 씀 → 이 파일은 다른 domain 파일을 import 하지 않음 (`npm run sync:edge`).
 */

/** 0~1 로 정규화한 상자 — 사진 왼쪽 위 기준 */
export type OcrBox = { x: number; y: number; w: number; h: number };
export type OcrLine = { text: string; box: OcrBox };
/** width · height: 인식한 사진 크기(px, 방향 보정 후). 줄 상자는 이 크기에 대한 비율 */
export type OcrResult = { width: number; height: number; lines: OcrLine[] };

const centerY = (b: OcrBox) => b.y + b.h / 2;

/**
 * 읽는 순서로 정렬 — 위에서 아래, 같은 높이(세로 중심이 줄 높이 절반 안)면 왼쪽부터.
 * 빈 줄은 뺌.
 */
export function orderLines(lines: readonly OcrLine[]): OcrLine[] {
  const sorted = lines
    .map((l) => ({ ...l, text: l.text.trim() }))
    .filter((l) => l.text)
    .sort((a, b) => centerY(a.box) - centerY(b.box));
  const rows: OcrLine[][] = [];
  for (const line of sorted) {
    const row = rows[rows.length - 1];
    const ref = row?.[0];
    if (
      ref &&
      Math.abs(centerY(line.box) - centerY(ref.box)) < Math.min(line.box.h, ref.box.h) * 0.5
    ) {
      row.push(line);
    } else rows.push([line]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.box.x - b.box.x));
}

// ───────────────────────── 쪽 번호 ─────────────────────────

/** 쪽 번호로 볼 위치 — 사진 위아래 이 비율 안 */
const PAGE_NUMBER_EDGE = 0.15;
const PAGE_NUMBER_TEXT = /^[\s\-–—·.]*(\d{1,4})[\s\-–—·.]*$/;

/**
 * 쪽 번호 자동 인식 — 사진 위나 아래 끝에 숫자만 있는 줄.
 * 펼친 두 쪽을 찍어 둘 이상이면 가장자리에 더 가까운 것, 같으면 작은 번호(왼쪽 쪽).
 */
export function detectPageNumber(
  lines: readonly OcrLine[],
): { page: number; index: number } | null {
  let best: { page: number; index: number; edge: number } | null = null;
  for (let index = 0; index < lines.length; index++) {
    const l = lines[index]!;
    const m = PAGE_NUMBER_TEXT.exec(l.text.trim());
    if (!m) continue;
    const page = Number(m[1]);
    const edge = Math.min(l.box.y, 1 - (l.box.y + l.box.h));
    if (page < 1 || edge > PAGE_NUMBER_EDGE) continue;
    const closer = !best || edge < best.edge - 0.01;
    const tieSmaller = !!best && Math.abs(edge - best.edge) <= 0.01 && page < best.page;
    if (closer || tieSmaller) best = { page, index, edge };
  }
  return best ? { page: best.page, index: best.index } : null;
}

/** 고를 수 있는 줄 — 쪽 번호 줄은 본문이 아니므로 뺌 */
export function selectableLines(lines: readonly OcrLine[]): OcrLine[] {
  const page = detectPageNumber(lines);
  return page ? lines.filter((_, i) => i !== page.index) : [...lines];
}

// ───────────────────────── 줄 고르기 ─────────────────────────

/**
 * 손가락 위치(0~1) → 가장 가까운 줄 번호. 줄 상자 안(위아래로 조금 여유)이면 그 줄,
 * 아니면 세로로 가장 가까운 줄. 줄이 없으면 -1.
 */
export function lineAtPoint(lines: readonly OcrLine[], x: number, y: number): number {
  let best = -1;
  let bestDist = Infinity;
  lines.forEach((l, i) => {
    const pad = l.box.h * 0.3;
    const top = l.box.y - pad;
    const bottom = l.box.y + l.box.h + pad;
    const dy = y < top ? top - y : y > bottom ? y - bottom : 0;
    const dx = x < l.box.x ? l.box.x - x : x > l.box.x + l.box.w ? x - (l.box.x + l.box.w) : 0;
    // 세로 거리를 먼저 — 줄 사이 여백에서는 위아래 줄 중 가까운 쪽
    const dist = dy * 10 + dx;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

export type LineRange = { start: number; end: number };

/** 드래그 시작 줄 ~ 지금 줄 → 범위 (위로 끌어도 됨) */
export function lineRange(anchor: number, current: number): LineRange {
  return { start: Math.min(anchor, current), end: Math.max(anchor, current) };
}

export function inRange(range: LineRange | null, index: number): boolean {
  return !!range && index >= range.start && index <= range.end;
}

/**
 * 고른 줄들을 한 문장으로 — 줄바꿈은 띄어쓰기로.
 * 영어 낱말이 줄 끝 하이픈으로 나뉘었으면 붙임 ("exam-" + "ple" → "example").
 */
export function joinLines(texts: readonly string[]): string {
  let out = '';
  for (const raw of texts) {
    const t = raw.trim();
    if (!t) continue;
    if (!out) out = t;
    else if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(t)) out = out.slice(0, -1) + t;
    else out += ` ${t}`;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function rangeText(lines: readonly OcrLine[], range: LineRange | null): string {
  if (!range) return '';
  return joinLines(lines.slice(range.start, range.end + 1).map((l) => l.text));
}

// ───────────────────────── Google Cloud Vision 응답 ─────────────────────────

type Vertex = { x?: number; y?: number };
type VisionSymbol = { text?: string; property?: { detectedBreak?: { type?: string } } };
type VisionWord = { boundingBox?: { vertices?: Vertex[] }; symbols?: VisionSymbol[] };
type VisionPage = {
  width?: number;
  height?: number;
  blocks?: { paragraphs?: { words?: VisionWord[] }[] }[];
};

/**
 * Cloud Vision `DOCUMENT_TEXT_DETECTION` 응답 → OcrResult (읽는 순서 줄).
 * 낱말 끝의 줄바꿈 표시(EOL_SURE_SPACE · LINE_BREAK · HYPHEN)로 줄을 나누고, 낱말 상자를 합쳐 줄 상자를 만듦.
 * 응답에 오류가 있으면 null. 글자가 없으면 빈 줄 목록.
 */
export function linesFromVision(response: unknown): OcrResult | null {
  const r = (response as { responses?: unknown[] } | null)?.responses?.[0] as
    { error?: unknown; fullTextAnnotation?: { pages?: VisionPage[] } } | undefined;
  if (!r || r.error) return null;
  const page = r.fullTextAnnotation?.pages?.[0];
  if (!page) return { width: 0, height: 0, lines: [] };
  const width = page.width ?? 0;
  const height = page.height ?? 0;
  if (width <= 0 || height <= 0) return { width: 0, height: 0, lines: [] };

  const lines: OcrLine[] = [];
  let text = '';
  let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  const flush = () => {
    if (text.trim() && box) {
      lines.push({
        text: text.trim(),
        box: {
          x: box.x0 / width,
          y: box.y0 / height,
          w: (box.x1 - box.x0) / width,
          h: (box.y1 - box.y0) / height,
        },
      });
    }
    text = '';
    box = null;
  };

  for (const block of page.blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const word of paragraph.words ?? []) {
        const vs = word.boundingBox?.vertices ?? [];
        if (vs.length) {
          const xs = vs.map((v) => v.x ?? 0);
          const ys = vs.map((v) => v.y ?? 0);
          const b = {
            x0: Math.min(...xs),
            y0: Math.min(...ys),
            x1: Math.max(...xs),
            y1: Math.max(...ys),
          };
          box = box
            ? {
                x0: Math.min(box.x0, b.x0),
                y0: Math.min(box.y0, b.y0),
                x1: Math.max(box.x1, b.x1),
                y1: Math.max(box.y1, b.y1),
              }
            : b;
        }
        for (const s of word.symbols ?? []) {
          text += s.text ?? '';
          const br = s.property?.detectedBreak?.type;
          if (br === 'SPACE' || br === 'SURE_SPACE') text += ' ';
          else if (br === 'EOL_SURE_SPACE' || br === 'LINE_BREAK') flush();
          else if (br === 'HYPHEN') {
            text += '-';
            flush();
          }
        }
      }
      flush();
    }
  }
  return { width, height, lines: orderLines(lines) };
}
