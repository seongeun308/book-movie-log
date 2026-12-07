// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 책 크기 — 책장(§4.6) 책등 높이·두께 계산용. import 없는 순수 파일 (Edge Function 에 복사됨).
 */

/** 직접 등록(15)에서 고르는 판형 → 세로(mm) */
export const BOOK_FORMATS = [
  { id: 'bunko', label: '문고판', heightMm: 148, widthMm: 105 },
  { id: 'sayuk', label: '사륙판', heightMm: 188, widthMm: 128 },
  { id: 'guk', label: '국판', heightMm: 210, widthMm: 148 },
  { id: 'singuk', label: '신국판', heightMm: 225, widthMm: 152 },
  { id: 'crown', label: '크라운판', heightMm: 248, widthMm: 176 },
  { id: 'sayukbae', label: '사륙배판', heightMm: 257, widthMm: 188 },
] as const;

export type BookFormatId = (typeof BOOK_FORMATS)[number]['id'];

/** 크기 정보가 없을 때 기본 판형 (신국판 — 국내 단행본에 가장 흔함, PLANNING §7.2) */
export const DEFAULT_BOOK_HEIGHT_MM = 225;

/**
 * 서지정보의 크기 문자열 → 세로·가로(mm).
 * "23 cm" / "22.5cm" (KORMARC: 세로 cm) · "152*225mm" / "152x225 mm" / "148*210" (가로*세로) 모두 받음.
 */
export function parseBookSize(raw: string | null | undefined): {
  heightMm: number | null;
  widthMm: number | null;
} {
  const none = { heightMm: null, widthMm: null };
  if (!raw) return none;
  const s = raw.replace(/\s+/g, '').toLowerCase();

  // 가로*세로 — 국립중앙도서관은 단위 없이 "148*210" 으로 줌(mm). cm 로 오면 10배
  const pair = s.match(/(\d+(?:\.\d+)?)[*x×](\d+(?:\.\d+)?)(mm|cm)?/);
  if (pair) {
    const unit = pair[3] === 'cm' ? 10 : 1;
    const a = Number(pair[1]) * unit;
    const b = Number(pair[2]) * unit;
    const h = Math.round(Math.max(a, b));
    const w = Math.round(Math.min(a, b));
    return h >= 80 && h <= 500 && w >= 50 ? { heightMm: h, widthMm: w } : none;
  }
  const cm = s.match(/(\d+(?:\.\d+)?)cm/);
  if (cm) {
    const h = Math.round(Number(cm[1]) * 10);
    return h >= 80 && h <= 500 ? { heightMm: h, widthMm: null } : none;
  }
  return none;
}

/** 쪽수 → 두께(mm) 추정. 일반 본문 용지 한 장(2쪽) ≈ 0.1mm + 표지 2mm */
export function estimateThicknessMm(pageCount: number | null | undefined): number | null {
  if (!pageCount || pageCount <= 0) return null;
  return Math.max(3, Math.round(pageCount * 0.05 + 2));
}

export type EditionExtent = {
  page_count: number | null;
  height_mm: number | null;
  width_mm: number | null;
  thickness_mm: number | null;
};

/**
 * 이미 저장된 판본에 빠진 쪽수·판형만 채울 값 (국립중앙도서관 키를 넣기 전에 저장된 판본 등).
 * 있는 값은 덮어쓰지 않음. 채울 게 없으면 null.
 */
export function extentBackfill(
  saved: EditionExtent,
  found: { pageCount: number | null; heightMm: number | null; widthMm: number | null },
): Partial<EditionExtent> | null {
  const patch: Partial<EditionExtent> = {};
  if (saved.page_count == null && found.pageCount) patch.page_count = found.pageCount;
  if (saved.height_mm == null && found.heightMm) patch.height_mm = found.heightMm;
  if (saved.width_mm == null && found.widthMm) patch.width_mm = found.widthMm;
  const pages = saved.page_count ?? patch.page_count;
  if (saved.thickness_mm == null && pages) patch.thickness_mm = estimateThicknessMm(pages);
  return Object.keys(patch).length ? patch : null;
}
