/**
 * 13 문장 발췌 · W18 — 글자 인식 결과(줄)를 다루는 규칙. PLANNING §4.9 OCR 흐름 / SCREENS 13 · W18.
 * iOS(기기 안 Vision) · Android(ML Kit) · 웹(브라우저 안 PaddleOCR, domain/paddleOcr.ts) 모두
 * 같은 모양(OcrResult)으로 맞춤.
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

// ───────────────────────── 쓸 수 없을 때 ─────────────────────────

/** 글자 인식을 못 할 때의 code — 화면은 "직접 입력"으로 안내 */
export type OcrUnavailableCode = 'ocr_disabled' | 'ocr_failed';

export const OCR_UNAVAILABLE_MESSAGE: Record<OcrUnavailableCode, string> = {
  ocr_disabled: '이 브라우저에서는 사진 글자 인식을 쓸 수 없어요. 직접 입력해 주세요.',
  ocr_failed: '사진에서 글자를 읽지 못했어요. 다른 사진을 올리거나 직접 입력해 주세요.',
};
