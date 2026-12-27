import { describe, expect, it } from 'vitest';

import {
  doneFirst,
  initialDay,
  monthByType,
  monthGreeting,
  monthPhrase,
  monthTitle,
  neighborDays,
  recentDone,
  weekdayName,
} from './home';

describe('monthGreeting', () => {
  it('책 권 · 영화 편', () => {
    expect(monthGreeting({ movie: 7, book: 5 })).toBe('이번 달 책 5권, 영화 7편');
    expect(monthGreeting({ movie: 0, book: 0 })).toBe('이번 달 책 0권, 영화 0편');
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

describe('monthTitle', () => {
  it('달마다 다른 한 줄', () => {
    expect(monthTitle(12)).toBe('12월, 한 해를 마무리하며');
    expect(monthTitle(1)).toBe('1월, 새해 첫 페이지를 펼치며');
    expect(monthPhrase(12)).toBe('한 해를 마무리하며');
    expect(new Set(Array.from({ length: 12 }, (_, i) => monthTitle(i + 1))).size).toBe(12);
  });
});

describe('monthByType', () => {
  const e = (date: string, type: 'movie' | 'book', status: 'done' | 'in_progress', id: string) => ({
    date,
    record: { type, status, id },
  });
  it('그 갈래만 날짜 최신순 · 완료 수', () => {
    const entries = [
      e('2026-12-02', 'book', 'done', 'a'),
      e('2026-12-05', 'movie', 'done', 'm'),
      e('2026-12-09', 'book', 'in_progress', 'b'),
      e('2026-12-09', 'book', 'done', 'c'),
    ];
    const r = monthByType(entries, 'book');
    // 완료 먼저(최신순), 그다음 진행 중
    expect(r.items.map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(r.total).toBe(3);
    expect(r.done).toBe(2);
    expect(monthByType(entries, 'movie')).toMatchObject({ total: 1, done: 1 });
    expect(monthByType([], 'movie')).toEqual({ items: [], total: 0, done: 0 });
  });
});

describe('initialDay', () => {
  it('오늘까지 중 가장 최근 기록한 날, 없으면 오늘', () => {
    expect(initialDay(['2026-12-02', '2026-12-09', '2026-12-25'], '2026-12-21')).toBe('2026-12-09');
    expect(initialDay([], '2026-12-21')).toBe('2026-12-21');
    expect(initialDay(['2026-12-25'], '2026-12-21')).toBe('2026-12-21');
  });
});

describe('weekdayName · neighborDays', () => {
  it('요일', () => {
    expect(weekdayName('2026-12-21')).toBe('월요일');
    expect(weekdayName('2026-12-20')).toBe('일요일');
  });
  it('앞뒤로 기록한 날, 오늘 이후는 뺌', () => {
    const days = ['2026-12-02', '2026-12-09', '2026-12-15', '2026-12-25'];
    expect(neighborDays(days, '2026-12-09', '2026-12-21')).toEqual({
      prev: '2026-12-02',
      next: '2026-12-15',
    });
    expect(neighborDays(days, '2026-12-15', '2026-12-21')).toEqual({
      prev: '2026-12-09',
      next: null,
    });
    expect(neighborDays([], '2026-12-15', '2026-12-21')).toEqual({ prev: null, next: null });
  });
});

describe('doneFirst', () => {
  it('끝낸 회차가 앞에, 나머지 순서는 그대로', () => {
    const e = (id: string, status: 'done' | 'in_progress') => ({
      date: '2026-12-21',
      record: { id, status },
    });
    const list = [e('a', 'in_progress'), e('b', 'done'), e('c', 'in_progress'), e('d', 'done')];
    expect(doneFirst(list).map((x) => x.record.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(list[0].record.id).toBe('a');
  });
});
