import { describe, expect, it } from 'vitest';

import {
  calendarDate,
  calendarEntries,
  cellPreview,
  dayKind,
  groupByDate,
  leadingBlanks,
  monthDays,
  progressBar,
} from './calendar';
import { applyStatusChange } from './status';
import type { RecordState } from './types';

const rec = (over: Partial<RecordState>): RecordState => ({
  id: 'r',
  workId: 'w',
  round: 1,
  status: 'planned',
  plannedDate: null,
  startedDate: null,
  finishedDate: null,
  rating: null,
  editionId: null,
  ...over,
});

describe('캘린더 노출 규칙 (§2.2 표)', () => {
  it.each([
    ['planned', { plannedDate: '2026-03-01' }, null],
    ['planned', {}, null],
    ['in_progress', { startedDate: '2026-03-01' }, '2026-03-01'],
    ['in_progress', {}, null],
    ['done', { startedDate: '2026-03-01', finishedDate: '2026-03-10' }, '2026-03-10'],
    ['done', { startedDate: '2026-03-01' }, null],
  ] as const)('%s %o → %s', (status, dates, expected) => {
    expect(calendarDate(rec({ status, ...dates }))).toBe(expected);
  });

  it('삭제된 기록은 노출 안 함', () => {
    expect(
      calendarDate(
        rec({ status: 'done', finishedDate: '2026-03-10', deletedAt: '2026-03-11T00:00:00Z' }),
      ),
    ).toBeNull();
  });

  it('§2.1 예시: 3/1 읽는 중 → 3/10 읽음 후 캘린더엔 3/10만', () => {
    const reading = rec({ status: 'in_progress', startedDate: '2026-03-01' });
    expect(calendarEntries([reading], '2026-03-01', '2026-03-31').map((e) => e.date)).toEqual([
      '2026-03-01',
    ]);
    const { record } = applyStatusChange(reading, { to: 'done', date: '2026-03-10' });
    expect(calendarEntries([record], '2026-03-01', '2026-03-31').map((e) => e.date)).toEqual([
      '2026-03-10',
    ]);
  });
});

describe('calendarEntries / groupByDate', () => {
  const records = [
    rec({ id: 'a', status: 'done', finishedDate: '2026-11-20' }),
    rec({ id: 'b', status: 'in_progress', startedDate: '2026-11-03' }),
    rec({ id: 'c', status: 'done', finishedDate: '2026-11-20' }),
    rec({ id: 'd', status: 'done', finishedDate: '2026-10-31' }),
  ];

  it('기간 양 끝 포함, 날짜순', () => {
    const e = calendarEntries(records, '2026-11-01', '2026-11-30');
    expect(e.map((x) => x.record.id)).toEqual(['b', 'a', 'c']);
  });

  it('날짜별로 묶음', () => {
    const g = groupByDate(calendarEntries(records, '2026-11-01', '2026-11-30'));
    expect(g.get('2026-11-20')?.map((r) => r.id)).toEqual(['a', 'c']);
    expect(g.size).toBe(2);
  });
});

describe('표시 도우미', () => {
  it('dayKind', () => {
    expect(dayKind([])).toBeNull();
    expect(dayKind(['movie', 'movie'])).toBe('movie');
    expect(dayKind(['book'])).toBe('book');
    expect(dayKind(['book', 'movie'])).toBe('both');
  });

  it('cellPreview: 썸네일 2개 + N', () => {
    expect(cellPreview([1, 2, 3, 4])).toEqual({ shown: [1, 2], more: 2 });
    expect(cellPreview([1])).toEqual({ shown: [1], more: 0 });
  });

  it('progressBar: 진행 중 + 시작일만', () => {
    expect(
      progressBar(rec({ status: 'in_progress', startedDate: '2026-11-28' }), '2026-12-04'),
    ).toEqual({
      from: '2026-11-28',
      to: '2026-12-04',
      days: 7,
    });
    expect(
      progressBar(
        rec({ status: 'done', startedDate: '2026-11-28', finishedDate: '2026-12-01' }),
        '2026-12-04',
      ),
    ).toBeNull();
    expect(progressBar(rec({ status: 'in_progress' }), '2026-12-04')).toBeNull();
  });

  it('monthDays / leadingBlanks', () => {
    expect(monthDays(2026, 2)).toHaveLength(28);
    expect(monthDays(2028, 2)).toHaveLength(29);
    expect(monthDays(2026, 12).at(-1)).toBe('2026-12-31');
    // 2026-11-01 은 일요일
    expect(leadingBlanks(2026, 11)).toBe(0);
    // 2026-12-01 은 화요일
    expect(leadingBlanks(2026, 12)).toBe(2);
  });
});
