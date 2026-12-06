import { describe, expect, it } from 'vitest';

import {
  charCount,
  EMPTY_DRAFT,
  groupByMonth,
  groupsByMonth,
  matchesQuery,
  monthLabel,
  normalizeDraft,
  parseBold,
  plainBody,
  reviewDraftError,
  reviewEmptyText,
  reviewsForRound,
  roundCounts,
  sortReviews,
  toggleBold,
  visibleReviews,
  type ReviewItem,
} from './review';

const review = (over: Partial<ReviewItem>): ReviewItem => ({
  id: 'r',
  recordId: 'rec1',
  workId: 'w',
  round: 1,
  rating: null,
  oneLiner: null,
  body: null,
  hasSpoiler: false,
  hidden: false,
  createdAt: '2026-12-01T00:00:00Z',
  ...over,
});

describe('리뷰 입력 검사 (06)', () => {
  it('한 줄 기록이나 감상평 중 하나는 있어야 함', () => {
    expect(reviewDraftError(EMPTY_DRAFT)).toMatch(/적어 주세요/);
    expect(reviewDraftError({ ...EMPTY_DRAFT, oneLiner: '   ' })).toMatch(/적어 주세요/);
    expect(reviewDraftError({ ...EMPTY_DRAFT, body: '좋았다' })).toBeNull();
  });

  it('한 줄 기록은 100자까지 (이모지도 한 글자)', () => {
    expect(reviewDraftError({ ...EMPTY_DRAFT, oneLiner: '가'.repeat(100) })).toBeNull();
    expect(reviewDraftError({ ...EMPTY_DRAFT, oneLiner: '가'.repeat(101) })).toMatch(/100자/);
    expect(charCount('👍🏻좋음')).toBe(4);
  });

  it('저장할 때 공백 정리, 빈 칸은 null', () => {
    expect(normalizeDraft({ ...EMPTY_DRAFT, oneLiner: ' 최고 ', body: '  ' })).toEqual({
      oneLiner: '최고',
      body: null,
      hasSpoiler: false,
    });
  });
});

describe('감상평 굵게', () => {
  it('**…** 만 굵게, 짝 없는 ** 는 그대로', () => {
    expect(parseBold('앞 **굵게** 뒤')).toEqual([
      { text: '앞 ', bold: false },
      { text: '굵게', bold: true },
      { text: ' 뒤', bold: false },
    ]);
    expect(parseBold('별 ** 하나')).toEqual([{ text: '별 ** 하나', bold: false }]);
    expect(parseBold('**줄\n바꿈**')).toEqual([{ text: '줄\n바꿈', bold: true }]);
    expect(plainBody('a **b** c')).toBe('a b c');
  });

  it('선택 영역 굵게 ⇄ 풀기', () => {
    const on = toggleBold('좋은 영화', 3, 5);
    expect(on).toEqual({ text: '좋은 **영화**', start: 5, end: 7 });
    expect(toggleBold(on.text, on.start, on.end)).toEqual({ text: '좋은 영화', start: 3, end: 5 });
    // ** 까지 함께 고른 경우도 풂
    expect(toggleBold('**굵게**', 0, 6)).toEqual({ text: '굵게', start: 0, end: 2 });
    // 빈 선택 → 커서 자리에 **** 넣고 가운데로
    expect(toggleBold('ab', 1, 1)).toEqual({ text: 'a****b', start: 3, end: 3 });
  });
});

describe('리뷰 목록', () => {
  const a = review({ id: 'a', round: 1, rating: 4, createdAt: '2026-12-01T00:00:00Z' });
  const b = review({
    id: 'b',
    round: 2,
    rating: 5,
    createdAt: '2026-12-03T00:00:00Z',
    recordId: 'rec2',
  });
  const c = review({ id: 'c', round: 1, rating: null, createdAt: '2026-12-02T00:00:00Z' });
  const h = review({ id: 'h', round: 1, hidden: true, createdAt: '2026-12-04T00:00:00Z' });

  it('숨김 리뷰는 보이지 않음 (완료에서 벗어난 회차 §2.1)', () => {
    expect(visibleReviews([a, h]).map((r) => r.id)).toEqual(['a']);
    expect(reviewsForRound([a, b, c, h], 'rec1').map((r) => r.id)).toEqual(['c', 'a']);
  });

  it('정렬 5가지 — 평점 없는 리뷰는 평점순에서 뒤로', () => {
    const ids = (s: Parameters<typeof sortReviews>[1]) =>
      sortReviews([a, b, c], s).map((r) => r.id);
    expect(ids('latest')).toEqual(['b', 'c', 'a']);
    expect(ids('oldest')).toEqual(['a', 'c', 'b']);
    expect(ids('ratingHigh')).toEqual(['b', 'a', 'c']);
    expect(ids('ratingLow')).toEqual(['a', 'b', 'c']);
    expect(ids('round')).toEqual(['a', 'c', 'b']);
  });

  it('회차별 개수', () => {
    expect(roundCounts([a, b, c])).toEqual([
      { round: 1, count: 2 },
      { round: 2, count: 1 },
    ]);
  });

  it('검색은 공백·대소문자 무시', () => {
    expect(matchesQuery(['Dune Part Two', null], 'dunepart')).toBe(true);
    expect(matchesQuery(['파묘'], '  ')).toBe(true);
    expect(matchesQuery(['파묘'], '곡성')).toBe(false);
  });

  it('빈 문구 — 완료가 아니면 숨겨진 개수 안내', () => {
    expect(reviewEmptyText('done', 0)).toBe('이 회차에 남긴 리뷰가 없어요.');
    expect(reviewEmptyText('in_progress', 0)).toBe('완료 후 리뷰를 남길 수 있어요.');
    expect(reviewEmptyText('in_progress', 2)).toMatch(/숨겨진 리뷰 2개/);
  });
});

describe('W14 월별 묶음', () => {
  it('이어지는 같은 달끼리 묶고 순서 유지', () => {
    const items = ['2026-12-05', '2026-12-01', '2026-11-30', '2026-12-10'];
    expect(groupByMonth(items, (d) => d.slice(0, 7))).toEqual([
      { month: '2026-12', items: ['2026-12-05', '2026-12-01'] },
      { month: '2026-11', items: ['2026-11-30'] },
      { month: '2026-12', items: ['2026-12-10'] },
    ]);
    expect(groupByMonth([], (d: string) => d)).toEqual([]);
  });

  it('날짜순 정렬일 때만 묶음 · 달 이름', () => {
    expect(groupsByMonth('latest')).toBe(true);
    expect(groupsByMonth('oldest')).toBe(true);
    expect(groupsByMonth('ratingHigh')).toBe(false);
    expect(monthLabel('2026-03')).toBe('2026년 3월');
  });
});
