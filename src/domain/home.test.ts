import { describe, expect, it } from 'vitest';

import { monthGreeting, recentDone } from './home';

describe('monthGreeting', () => {
  it('영화 편 · 책 권', () => {
    expect(monthGreeting({ movie: 7, book: 5 })).toBe('이번 달 영화 7편, 책 5권');
    expect(monthGreeting({ movie: 0, book: 0 })).toBe('이번 달 영화 0편, 책 0권');
  });
});

describe('recentDone', () => {
  const it_ = (
    id: string,
    status: 'done' | 'in_progress' | 'planned',
    statusDate: string | null,
  ) => ({
    id,
    status,
    statusDate,
  });
  it('완료 + 날짜 있는 것만 완료일 최신순, 개수 제한', () => {
    const items = [
      it_('a', 'done', '2026-11-01'),
      it_('b', 'in_progress', '2026-12-01'),
      it_('c', 'done', '2026-12-03'),
      it_('d', 'done', null),
      it_('e', 'done', '2026-11-01'),
      it_('f', 'planned', null),
    ];
    expect(recentDone(items, 10).map((x) => x.id)).toEqual(['c', 'a', 'e']);
    expect(recentDone(items, 2).map((x) => x.id)).toEqual(['c', 'a']);
  });
});
