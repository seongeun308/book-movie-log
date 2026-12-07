import { describe, expect, it } from 'vitest';

import {
  BACKGROUND_STYLES,
  backgroundChoices,
  clip,
  ensureContrast,
  EXPORT_RATIOS,
  EXPORT_TEXT_DARK,
  EXPORT_TEXT_LIGHT,
  exportFileName,
  exportPixelSize,
  fitPreview,
  initialKind,
  makeBackground,
  maxQuoteLength,
  MIN_TEXT_CONTRAST,
  mix,
  pickTextColor,
  plainBody,
  QUOTE_FONT_MAX,
  QUOTE_FONT_MIN,
  quoteCardContent,
  quoteFontScale,
  recordCardContent,
  reviewBodyLimit,
  reviewCardContent,
  roundHasHiddenSpoiler,
} from './exportCard';
import { contrastRatio } from './shelf';

describe('비율 · 크기', () => {
  it('저장 크기는 가로 1080 기준', () => {
    expect(exportPixelSize('1:1')).toEqual({ width: 1080, height: 1080 });
    expect(exportPixelSize('4:5')).toEqual({ width: 1080, height: 1350 });
    expect(exportPixelSize('9:16')).toEqual({ width: 1080, height: 1920 });
    // 포토카드 55×85mm
    expect(exportPixelSize('photocard')).toEqual({ width: 1080, height: 1669 });
  });

  it('미리보기는 칸 안에 비율을 지켜 가장 크게', () => {
    expect(fitPreview('1:1', 300, 500)).toEqual({ width: 300, height: 300 });
    expect(fitPreview('9:16', 400, 480)).toEqual({ width: 270, height: 480 });
    expect(fitPreview('4:5', 0, 100)).toEqual({ width: 0, height: 0 });
  });
});

describe('배경색 고르기', () => {
  it('대표색에서 잘못된 값·중복을 빼고 4개까지', () => {
    expect(
      backgroundChoices(
        ['#aabbcc', '#AABBCC', 'red', '#112233', '#1', '#445566', '#778899', '#000000'],
        'book',
      ),
    ).toEqual(['#AABBCC', '#112233', '#445566', '#778899']);
  });

  it('대표색이 없으면 종류별 기본색', () => {
    expect(backgroundChoices(null, 'movie')[0]).toBe('#4A5A6E');
    expect(backgroundChoices([], 'book')[0]).toBe('#B49B7E');
  });
});

describe('대비', () => {
  it('mix 는 양 끝을 그대로', () => {
    expect(mix('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mix('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });

  it('대비가 모자라면 배경을 글자 반대쪽으로 보정', () => {
    // 중간 회색에 흰 글자 → 어둡게
    const fixed = ensureContrast('#9A9A9A', EXPORT_TEXT_LIGHT);
    expect(contrastRatio(fixed, EXPORT_TEXT_LIGHT)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    // 충분하면 그대로
    expect(ensureContrast('#000000', EXPORT_TEXT_LIGHT)).toBe('#000000');
  });

  it('글자색은 여러 배경 중 가장 나쁜 대비가 큰 쪽', () => {
    expect(pickTextColor(['#111111'])).toBe(EXPORT_TEXT_LIGHT);
    expect(pickTextColor(['#F5F0E6'])).toBe(EXPORT_TEXT_DARK);
  });
});

describe('makeBackground', () => {
  const palettes = [
    ['#F4E04D', '#2B2B2B'],
    ['#7F7F7F'],
    ['#C0392B', '#F1C40F', '#2980B9'],
    ['#FFFFFF'],
    ['#000000', '#FFFFFF'],
  ];

  it('모든 스타일·색에서 본문·보조 글자가 4.5:1 이상', () => {
    for (const p of palettes) {
      for (const style of BACKGROUND_STYLES) {
        for (let i = 0; i < p.length; i++) {
          const bg = makeBackground(p, i, style);
          for (const surface of [bg.base, bg.accent]) {
            expect(contrastRatio(surface, bg.text)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
            expect(contrastRatio(surface, bg.sub)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          }
        }
      }
    }
  });

  it('단색은 이미지 없음, 그라데이션·패턴은 CSS 배경', () => {
    expect(makeBackground(['#2C3E50'], 0, 'solid').image).toBeNull();
    expect(makeBackground(['#2C3E50', '#E74C3C'], 0, 'gradient').image).toMatch(
      /^linear-gradient\(135deg/,
    );
    const pattern = makeBackground(['#2C3E50'], 0, 'pattern');
    expect(pattern.image).toMatch(/^radial-gradient/);
    expect(pattern.patternSize).toBeGreaterThan(0);
  });

  it('색 번호는 돌아가며 (음수 포함)', () => {
    const p = ['#2C3E50', '#8E44AD'];
    expect(makeBackground(p, 2, 'solid').base).toBe(makeBackground(p, 0, 'solid').base);
    expect(makeBackground(p, -1, 'solid').base).toBe(makeBackground(p, 1, 'solid').base);
  });
});

describe('문장 글자 크기', () => {
  it('짧은 문장은 가장 크게, 긴 문장은 작게', () => {
    expect(quoteFontScale(10, '1:1')).toBe(QUOTE_FONT_MAX);
    expect(quoteFontScale(100, '1:1')).toBeLessThan(quoteFontScale(40, '1:1'));
    expect(quoteFontScale(10_000, '1:1')).toBe(QUOTE_FONT_MIN);
  });

  it('세로로 긴 비율일수록 같은 문장을 크게', () => {
    expect(quoteFontScale(150, '9:16')).toBeGreaterThan(quoteFontScale(150, '1:1'));
  });

  it('최대 글자 수도 세로가 길수록 많음', () => {
    const lens = EXPORT_RATIOS.map(maxQuoteLength);
    expect(maxQuoteLength('1:1')).toBeGreaterThan(100);
    expect(maxQuoteLength('9:16')).toBeGreaterThan(maxQuoteLength('4:5'));
    expect(Math.min(...lens)).toBe(maxQuoteLength('1:1'));
  });
});

describe('자르기 · 감상평', () => {
  it('넘으면 "…" 붙여 max 글자 이하', () => {
    expect(clip('짧은 문장', 10)).toBe('짧은 문장');
    const out = clip('가나다라마바사아자차카타파하', 6);
    expect(out).toBe('가나다라마…');
    expect([...out].length).toBeLessThanOrEqual(6);
  });

  it('가능하면 마지막 공백에서 자름', () => {
    expect(clip('오늘은 날씨가 좋아서 산책을 했다', 15)).toBe('오늘은 날씨가 좋아서…');
  });

  it('서식 표시와 줄바꿈을 정리', () => {
    expect(plainBody('첫 줄 **굵게**\n\n둘째 줄  ')).toBe('첫 줄 굵게 둘째 줄');
  });

  it('감상평 글자 수는 세로가 길수록 많고, 한 줄 기록이 길면 줄어듦', () => {
    expect(reviewBodyLimit('9:16')).toBeGreaterThan(reviewBodyLimit('1:1'));
    expect(reviewBodyLimit('1:1', 30)).toBeLessThan(reviewBodyLimit('1:1'));
    // 1:1 에 한 줄 기록 100자면 감상평은 넣지 않음
    expect(reviewBodyLimit('1:1', 100)).toBe(0);
  });
});

describe('기타', () => {
  it('파일 이름', () => {
    expect(exportFileName('quote', '2026-12-08')).toBe('book-movie-log-quote-20261208.png');
  });

  it('처음 종류 — 요청한 것이 없으면 있는 것 중 앞에서', () => {
    const all = { quote: true, record: true, review: true };
    expect(initialKind('review', all)).toBe('review');
    expect(initialKind('review', { quote: false, record: true, review: false })).toBe('record');
    expect(initialKind(undefined, { quote: true, record: true, review: false })).toBe('quote');
    expect(initialKind('quote', { quote: false, record: false, review: false })).toBeNull();
  });
});

describe('카드 내용', () => {
  const book = { type: 'book' as const, title: '거울의 도시', people: '김작가' };
  const review = (over: Partial<Parameters<typeof reviewCardContent>[1]> = {}) => ({
    oneLiner: '좋았다',
    body: '**아주** 좋았다\n정말',
    hasSpoiler: false,
    createdAt: '2026-12-01T00:00:00Z',
    round: 2,
    rating: 4.5,
    ...over,
  });

  it('문장 카드 — 작품 · 쪽, 끄면 없음', () => {
    const c = quoteCardContent(book, { text: '문장', location: 'p. 12' }, '4:5', true);
    expect(c.source).toBe('거울의 도시 · p. 12');
    expect(c.fontScale).toBe(QUOTE_FONT_MAX);
    expect(quoteCardContent(book, { text: '문장', location: null }, '4:5', true).source).toBe(
      '거울의 도시',
    );
    expect(
      quoteCardContent(book, { text: '문장', location: 'p. 1' }, '4:5', false).source,
    ).toBeNull();
  });

  it('문장 카드 — 너무 길면 잘라서 가장 작은 글자로', () => {
    const c = quoteCardContent(book, { text: '가'.repeat(2000), location: null }, '1:1', true);
    expect(c.text.endsWith('…')).toBe(true);
    expect([...c.text].length).toBeLessThanOrEqual(maxQuoteLength('1:1'));
    expect(c.fontScale).toBeCloseTo(QUOTE_FONT_MIN, 3);
  });

  it('기록 카드 — 최근 한 줄 기록, 스포일러는 기본으로 뺌', () => {
    const reviews = [
      review({ oneLiner: '예전', createdAt: '2026-11-01T00:00:00Z' }),
      review({ oneLiner: '스포', hasSpoiler: true, createdAt: '2026-12-05T00:00:00Z' }),
    ];
    const record = { round: 2, rating: 4, period: '2026.11.01 ~ 11.20' };
    const opts = { showRating: true, showOneLiner: true, revealSpoiler: false };
    const c = recordCardContent(book, record, reviews, opts);
    expect(c).toMatchObject({ label: '책 · 2회차', oneLiner: '예전', rating: 4 });
    expect(
      recordCardContent(book, record, reviews, { ...opts, revealSpoiler: true }).oneLiner,
    ).toBe('스포');
    expect(
      recordCardContent(book, record, reviews, { ...opts, showRating: false }).rating,
    ).toBeNull();
    expect(roundHasHiddenSpoiler(reviews)).toBe(true);
    expect(roundHasHiddenSpoiler([reviews[0]!])).toBe(false);
  });

  it('리뷰 — 감상평 서식 정리, 스포일러면 내용 가림', () => {
    const opts = { showRating: true, revealSpoiler: false };
    const c = reviewCardContent(book, review(), '4:5', opts);
    expect(c).toMatchObject({
      label: '거울의 도시 · 2회차',
      body: '아주 좋았다 정말',
      spoilerHidden: false,
    });
    const s = reviewCardContent(book, review({ hasSpoiler: true }), '4:5', opts);
    expect(s).toMatchObject({ oneLiner: null, body: null, spoilerHidden: true });
    const shown = reviewCardContent(book, review({ hasSpoiler: true }), '4:5', {
      ...opts,
      revealSpoiler: true,
    });
    expect(shown.body).toBe('아주 좋았다 정말');
  });
});
