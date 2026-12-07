/**
 * 이미지로 내보내기 규칙 (PLANNING §4.13 · §12 #9 · #11 / SCREENS 14 · W19)
 * - 실제 포스터·표지는 넣지 않고 작품 대표색(2~4색)으로 배경을 만듦
 * - 비율 1:1 · 4:5 · 9:16 · 포토카드(55×85mm)
 * - 글자는 배경 대비 4.5:1 이상이 되게 배경 쪽을 어둡게/밝게 보정
 */
import { contrastRatio } from './shelf';
import type { WorkType } from './types';

// ───────────────────────── 종류 · 비율 ─────────────────────────

export const EXPORT_KINDS = ['quote', 'record', 'review'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

export const EXPORT_KIND_LABEL: Record<ExportKind, string> = {
  quote: '문장 카드',
  record: '기록 카드',
  review: '리뷰',
};

export function isExportKind(v: unknown): v is ExportKind {
  return EXPORT_KINDS.includes(v as ExportKind);
}

export const EXPORT_RATIOS = ['1:1', '4:5', '9:16', 'photocard'] as const;
export type ExportRatio = (typeof EXPORT_RATIOS)[number];

export const EXPORT_RATIO_LABEL: Record<ExportRatio, string> = {
  '1:1': '1:1',
  '4:5': '4:5',
  '9:16': '9:16',
  photocard: '포토카드',
};

/** 가로 : 세로 */
const RATIO: Record<ExportRatio, [number, number]> = {
  '1:1': [1, 1],
  '4:5': [4, 5],
  '9:16': [9, 16],
  photocard: [55, 85],
};

/** 내보낼 이미지 가로 픽셀 — 인스타 피드·스토리 기준 1080 */
export const EXPORT_WIDTH = 1080;

/** 세로 / 가로 */
export function aspect(ratio: ExportRatio): number {
  const [w, h] = RATIO[ratio];
  return h / w;
}

/** 저장할 이미지 크기 (px) */
export function exportPixelSize(ratio: ExportRatio, width = EXPORT_WIDTH) {
  return { width, height: Math.round(width * aspect(ratio)) };
}

/** 미리보기 크기 — 주어진 칸(maxWidth × maxHeight) 안에 비율을 지켜 가장 크게 */
export function fitPreview(ratio: ExportRatio, maxWidth: number, maxHeight: number) {
  const a = aspect(ratio);
  const width = Math.max(0, Math.floor(Math.min(maxWidth, maxHeight / a)));
  return { width, height: Math.round(width * a) };
}

// ───────────────────────── 배경 ─────────────────────────

export const BACKGROUND_STYLES = ['solid', 'gradient', 'pattern'] as const;
export type BackgroundStyle = (typeof BACKGROUND_STYLES)[number];

export const BACKGROUND_STYLE_LABEL: Record<BackgroundStyle, string> = {
  solid: '단색',
  gradient: '그라데이션',
  pattern: '패턴',
};

export const EXPORT_TEXT_DARK = '#1A1A1A';
export const EXPORT_TEXT_LIGHT = '#FFFFFF';
/** 본문 글자 최소 대비 (WCAG AA) */
export const MIN_TEXT_CONTRAST = 4.5;

/** 대표색이 없을 때 — 영화 슬레이트 / 책 샌드 (SCREENS §1) */
const FALLBACK_PALETTE: Record<WorkType, string[]> = {
  movie: ['#4A5A6E', '#2C3644'],
  book: ['#B49B7E', '#7A6450'],
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** 고를 수 있는 배경색 — 작품 대표색(중복·잘못된 값 제외), 없으면 종류별 기본색 */
export function backgroundChoices(palette: readonly string[] | null | undefined, type: WorkType) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of palette ?? []) {
    if (!HEX.test(c)) continue;
    const hex = c.toUpperCase();
    if (seen.has(hex)) continue;
    seen.add(hex);
    out.push(hex);
    if (out.length >= 4) break;
  }
  return out.length ? out : FALLBACK_PALETTE[type];
}

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(c: Rgb): string {
  return `#${c
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`;
}

/** a 를 b 쪽으로 t(0~1)만큼 섞음 */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as Rgb);
}

/**
 * 글자와의 대비가 min 이상이 될 때까지 배경을 글자 반대쪽(흰 글자면 검정, 검은 글자면 흰색)으로 섞음.
 * 이미 충분하면 그대로.
 */
export function ensureContrast(background: string, text: string, min = MIN_TEXT_CONTRAST): string {
  if (contrastRatio(background, text) >= min) return background;
  const toward = text === EXPORT_TEXT_LIGHT ? '#000000' : '#FFFFFF';
  for (let t = 0.05; t <= 1; t += 0.05) {
    const c = mix(background, toward, t);
    if (contrastRatio(c, text) >= min) return c;
  }
  return toward;
}

/** 글자색 — 배경색들 모두에 대해 대비가 가장 낮은 값이 큰 쪽 (흰색 / 검정) */
export function pickTextColor(backgrounds: readonly string[]): string {
  const worst = (text: string) => Math.min(...backgrounds.map((b) => contrastRatio(b, text)));
  return worst(EXPORT_TEXT_LIGHT) >= worst(EXPORT_TEXT_DARK) ? EXPORT_TEXT_LIGHT : EXPORT_TEXT_DARK;
}

export type ExportBackground = {
  style: BackgroundStyle;
  /** 바탕색 (단색이면 이것만) */
  base: string;
  /** 그라데이션 끝 색 / 패턴 점 색 */
  accent: string;
  /** 본문 글자 */
  text: string;
  /** 보조 글자 (작품·쪽·워터마크) — 본문보다 옅지만 4.5:1 이상 */
  sub: string;
  /** CSS 배경 이미지 (단색이면 null) — RN backgroundImage · 웹 그대로 */
  image: string | null;
  /** 패턴 반복 크기 (width 기준 비율, 단색·그라데이션이면 null) */
  patternSize: number | null;
};

/**
 * 배경 만들기 — choices 중 colorIndex 색을 바탕으로.
 * 그라데이션: 바탕색 → 다음 대표색(없으면 바탕색을 어둡게/밝게), 135°.
 * 패턴: 바탕색 위에 다음 대표색 점 격자(작게, 글자 뒤라 옅게).
 */
export function makeBackground(
  choices: readonly string[],
  colorIndex: number,
  style: BackgroundStyle,
): ExportBackground {
  const i = ((colorIndex % choices.length) + choices.length) % choices.length;
  const first = choices[i]!;
  const next = choices.length > 1 ? choices[(i + 1) % choices.length]! : null;

  if (style === 'gradient') {
    const second = next ?? mix(first, '#000000', 0.35);
    const text = pickTextColor([first, second]);
    const a = ensureContrast(first, text);
    const b = ensureContrast(second, text);
    return {
      style,
      base: a,
      accent: b,
      text,
      sub: subColor(text, [a, b]),
      image: `linear-gradient(135deg, ${a} 0%, ${b} 100%)`,
      patternSize: null,
    };
  }

  const text = pickTextColor([first]);
  const base = ensureContrast(first, text);
  if (style === 'pattern') {
    // 점은 글자 쪽 색을 살짝 섞어 바탕과 구분만 되게 — 글자 대비를 해치지 않을 만큼
    const dot = next && contrastRatio(next, base) > 1.3 ? next : mix(base, text, 0.18);
    const accent = ensureContrast(dot, text);
    return {
      style,
      base,
      accent,
      text,
      sub: subColor(text, [base, accent]),
      image: `radial-gradient(circle, ${accent} 0%, ${accent} 18%, transparent 20%)`,
      patternSize: 0.06,
    };
  }
  return {
    style,
    base,
    accent: base,
    text,
    sub: subColor(text, [base]),
    image: null,
    patternSize: null,
  };
}

/** 보조 글자색 — 본문색을 바탕 쪽으로 섞되 모든 배경에서 4.5:1 이상 남는 만큼만 */
function subColor(text: string, backgrounds: readonly string[]): string {
  const bg = backgrounds[0]!;
  for (let t = 0.35; t > 0; t -= 0.05) {
    const c = mix(text, bg, t);
    if (backgrounds.every((b) => contrastRatio(b, c) >= MIN_TEXT_CONTRAST)) return c;
  }
  return text;
}

// ───────────────────────── 글자 크기 ─────────────────────────

/** 문장 글자 크기 범위 (카드 가로 대비) */
export const QUOTE_FONT_MAX = 0.08;
export const QUOTE_FONT_MIN = 0.04;
/** 줄 높이 배율 */
export const QUOTE_LINE_HEIGHT = 1.6;
/** 문장이 쓸 수 있는 높이 비율 (나머지는 여백 · 작품 정보 · 워터마크) */
const QUOTE_AREA = 0.55;
/** 한 줄에 쓰는 가로 비율 (좌우 여백 제외) */
const QUOTE_LINE_WIDTH = 0.8;

/**
 * 문장 글자 크기 (카드 가로 대비 비율) — 글자 수가 많을수록, 카드가 납작할수록 작게.
 * 한글 한 글자 ≈ 글자 크기 1em 로 보고, 문장이 QUOTE_AREA 높이 안에 들어가는 가장 큰 크기.
 */
export function quoteFontScale(textLength: number, ratio: ExportRatio): number {
  const len = Math.max(1, textLength);
  // 줄 수 = len × f / LINE_WIDTH, 높이 = 줄 수 × f × LINE_HEIGHT ≤ AREA × aspect
  const f = Math.sqrt((QUOTE_AREA * aspect(ratio) * QUOTE_LINE_WIDTH) / (len * QUOTE_LINE_HEIGHT));
  return Math.min(QUOTE_FONT_MAX, Math.max(QUOTE_FONT_MIN, f));
}

/** 가장 작은 글자로도 들어가는 글자 수 */
export function maxQuoteLength(ratio: ExportRatio): number {
  return Math.floor(
    (QUOTE_AREA * aspect(ratio) * QUOTE_LINE_WIDTH) /
      (QUOTE_FONT_MIN * QUOTE_FONT_MIN * QUOTE_LINE_HEIGHT),
  );
}

/** 글자 수 (이모지·조합 문자를 한 글자로) */
export function charLength(text: string): number {
  return [...text].length;
}

/** max 글자를 넘으면 자르고 "…" — 단어 중간을 피하려 마지막 공백에서 (너무 앞이면 그냥 자름) */
export function clip(text: string, max: number): string {
  const chars = [...text.trim()];
  if (chars.length <= max) return chars.join('');
  const cut = chars.slice(0, Math.max(1, max - 1)).join('');
  const space = cut.lastIndexOf(' ');
  const head = space > cut.length * 0.7 ? cut.slice(0, space) : cut;
  return `${head.trimEnd()}…`;
}

// ───────────────────────── 리뷰 ─────────────────────────

/**
 * 감상평 글자 수 — 세로가 길수록 많이, 한 줄 기록이 길수록 적게(한 줄 기록은 글자가 커서 1.6배로 셈).
 * 20자도 안 남으면 0 (감상평을 넣지 않음)
 */
export function reviewBodyLimit(ratio: ExportRatio, oneLinerLength = 0): number {
  const n = Math.round(120 * aspect(ratio) - 1.6 * oneLinerLength);
  return n >= 20 ? n : 0;
}

/** 한 줄 기록 글자 크기 (카드 가로 대비) — 30자 넘으면 한 단계 작게 */
export function reviewOneLinerScale(length: number): number {
  return length > 30 ? 0.052 : 0.064;
}

/** 감상평에서 서식 표시(**굵게**)를 빼고 줄바꿈을 한 칸으로 */
export function plainBody(body: string): string {
  return body
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\s*\n+\s*/g, ' ')
    .trim();
}

// ───────────────────────── 파일 이름 ─────────────────────────

/** "book-movie-log-quote-20261207.png" — 작품 제목은 넣지 않음 (파일 시스템마다 허용 글자가 달라서) */
export function exportFileName(kind: ExportKind, today: string): string {
  return `book-movie-log-${kind}-${today.replaceAll('-', '')}.png`;
}

// ───────────────────────── 선택 ─────────────────────────

/** 처음 보여 줄 종류 — 요청한 종류가 비어 있으면 있는 것 중 앞에서부터 */
export function initialKind(
  requested: ExportKind | undefined,
  available: Record<ExportKind, boolean>,
): ExportKind | null {
  if (requested && available[requested]) return requested;
  return EXPORT_KINDS.find((k) => available[k]) ?? null;
}

// ───────────────────────── 카드 내용 ─────────────────────────

export type ExportWork = {
  type: WorkType;
  title: string;
  /** 감독 / 저자 (없으면 null) */
  people: string | null;
};

export type QuoteCardContent = {
  kind: 'quote';
  text: string;
  /** 문장 글자 크기 (카드 가로 대비) */
  fontScale: number;
  /** "제목 · p. 123" — 끄면 null */
  source: string | null;
};

export type RecordCardContent = {
  kind: 'record';
  /** "책 · 2회차" */
  label: string;
  title: string;
  people: string | null;
  /** "2026.03.01 ~ 03.10" */
  period: string | null;
  rating: number | null;
  oneLiner: string | null;
};

export type ReviewCardContent = {
  kind: 'review';
  /** "제목 · 2회차" */
  label: string;
  people: string | null;
  rating: number | null;
  oneLiner: string | null;
  body: string | null;
  /** 스포일러라 내용을 가렸는지 */
  spoilerHidden: boolean;
};

export type CardContent = QuoteCardContent | RecordCardContent | ReviewCardContent;

const TYPE_LABEL: Record<WorkType, string> = { movie: '영화', book: '책' };

export function quoteCardContent(
  work: ExportWork,
  quote: { text: string; location: string | null },
  ratio: ExportRatio,
  showSource: boolean,
): QuoteCardContent {
  const text = clip(quote.text, maxQuoteLength(ratio));
  return {
    kind: 'quote',
    text,
    fontScale: quoteFontScale(charLength(text), ratio),
    source: showSource ? [work.title, quote.location].filter(Boolean).join(' · ') : null,
  };
}

export type ExportReview = {
  oneLiner: string | null;
  body: string | null;
  hasSpoiler: boolean;
  createdAt: string;
};

/**
 * 기록 카드 — 한 줄 기록은 그 회차 리뷰 중 가장 최근 것.
 * 스포일러 리뷰는 revealSpoiler 일 때만 (기본 가림, §4.8)
 */
export function recordCardContent(
  work: ExportWork,
  record: { round: number; rating: number | null; period: string | null },
  roundReviews: readonly ExportReview[],
  opts: { showRating: boolean; showOneLiner: boolean; revealSpoiler: boolean },
): RecordCardContent {
  const latest = [...roundReviews]
    .filter((r) => r.oneLiner?.trim() && (opts.revealSpoiler || !r.hasSpoiler))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return {
    kind: 'record',
    label: `${TYPE_LABEL[work.type]} · ${record.round}회차`,
    title: work.title,
    people: work.people,
    period: record.period,
    rating: opts.showRating ? record.rating : null,
    oneLiner: opts.showOneLiner && latest?.oneLiner ? latest.oneLiner.trim() : null,
  };
}

/** 그 회차에 스포일러 때문에 기록 카드에서 빠지는 한 줄 기록이 있는지 */
export function roundHasHiddenSpoiler(roundReviews: readonly ExportReview[]): boolean {
  return roundReviews.some((r) => r.hasSpoiler && r.oneLiner?.trim());
}

export function reviewCardContent(
  work: ExportWork,
  review: ExportReview & { round: number; rating: number | null },
  ratio: ExportRatio,
  opts: { showRating: boolean; revealSpoiler: boolean },
): ReviewCardContent {
  const hide = review.hasSpoiler && !opts.revealSpoiler;
  const oneLiner = hide ? null : review.oneLiner?.trim() || null;
  const body = review.body ? plainBody(review.body) : '';
  const limit = reviewBodyLimit(ratio, oneLiner ? charLength(oneLiner) : 0);
  return {
    kind: 'review',
    label: `${work.title} · ${review.round}회차`,
    people: work.people,
    rating: opts.showRating ? review.rating : null,
    oneLiner,
    body: hide || !body || !limit ? null : clip(body, limit),
    spoilerHidden: hide,
  };
}
