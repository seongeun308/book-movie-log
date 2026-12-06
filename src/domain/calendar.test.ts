/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

import {
  calendarDate,
  calendarEntries,
  cellPreview,
  countByType,
  dayKind,
  dayKinds,
  filterByType,
  groupByDate,
  leadingBlanks,
  matchPeriod,
  monthDays,
  periodDays,
  periodLabel,
  periodOf,
  periodSummary,
  progressBar,
  progressCoverage,
  recordedDayCount,
  shiftPeriod,
  summaryText,
  topRated,
} from './calendar';
import sql from '../../supabase/tests/calendar.test.sql?raw';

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

describe('v_calendar_entries 와 같은 결과 (pgTAP calendar.test.sql 의 케이스 표)', () => {
  const block = sql.split('-- cases:begin')[1]?.split('-- cases:end')[0] ?? '';
  const v = (s: string) => (s === 'null' ? null : s.slice(1, -1));
  const cases = [
    ...block.matchAll(/\((\d+), '(\w+)', ([^,]+), ([^,]+), ([^,]+), (true|false), ([^)]+)\)/g),
  ].map((m) => ({
    n: Number(m[1]),
    record: rec({
      status: m[2] as RecordState['status'],
      plannedDate: v(m[3]),
      startedDate: v(m[4]),
      finishedDate: v(m[5]),
      deletedAt: m[6] === 'true' ? '2026-03-11T00:00:00Z' : null,
    }),
    expected: v(m[7].trim()),
  }));

  it('표를 읽음', () => {
    expect(cases.length).toBeGreaterThanOrEqual(10);
    expect(cases.map((c) => c.n)).toEqual(cases.map((_, i) => i + 1));
  });

  it.each(cases.map((c) => [c.n, c] as const))('케이스 %i', (_n, c) => {
    expect(calendarDate(c.record)).toBe(c.expected);
  });
});

describe('기간 (07 · 07-1 · 07-2)', () => {
  it('주: 일~토, 두 달에 걸친 주는 수요일이 속한 달(4일 이상 걸친 달)', () => {
    const w = periodOf('week', '2026-11-25');
    expect(w).toEqual({ view: 'week', from: '2026-11-22', to: '2026-11-28' });
    expect(periodLabel(w)).toBe('11월 4주차 · 11.22 – 11.28');
    // 11.29(일)~12.5(토): 수요일 12.2 → 12월 1주차
    expect(periodLabel(periodOf('week', '2026-12-01'))).toBe('12월 1주차 · 11.29 – 12.5');
    // 9.27(일)~10.3(토): 9월 4일·10월 3일 → 9월 5주차 (목요일 기준이면 10월이 됨)
    expect(periodLabel(periodOf('week', '2026-10-01'))).toBe('9월 5주차 · 9.27 – 10.3');
    // 6.28(일)~7.4(토): 6월 3일·7월 4일 → 7월 1주차
    expect(periodLabel(periodOf('week', '2026-06-29'))).toBe('7월 1주차 · 6.28 – 7.4');
    expect(periodDays(w)).toHaveLength(7);
  });

  it('월·년', () => {
    expect(periodOf('month', '2026-02-14')).toEqual({
      view: 'month',
      from: '2026-02-01',
      to: '2026-02-28',
    });
    expect(periodLabel(periodOf('month', '2026-02-14'))).toBe('2026년 2월');
    expect(periodOf('year', '2026-06-01')).toEqual({
      view: 'year',
      from: '2026-01-01',
      to: '2026-12-31',
    });
  });

  it('이동: 연말·연초 넘김', () => {
    expect(shiftPeriod(periodOf('month', '2026-12-31'), 1).from).toBe('2027-01-01');
    expect(shiftPeriod(periodOf('month', '2026-01-31'), -1).from).toBe('2025-12-01');
    expect(shiftPeriod(periodOf('month', '2026-01-31'), 1).to).toBe('2026-02-28');
    expect(shiftPeriod(periodOf('week', '2026-12-30'), 1).from).toBe('2027-01-03');
    expect(shiftPeriod(periodOf('year', '2026-03-03'), -1).to).toBe('2025-12-31');
  });
});

describe('필터·요약', () => {
  type Row = RecordState & { type: 'movie' | 'book'; title: string };
  const row = (over: Partial<Row>): Row => ({ ...rec({}), type: 'movie', title: '', ...over });
  const rows: Row[] = [
    row({ id: 'm1', workId: 'wm1', status: 'done', finishedDate: '2026-11-03', title: '가' }),
    row({
      id: 'm2',
      workId: 'wm1',
      round: 2,
      status: 'done',
      finishedDate: '2026-11-20',
      title: '가',
    }),
    row({
      id: 'b1',
      workId: 'wb1',
      type: 'book',
      status: 'in_progress',
      startedDate: '2026-11-20',
      title: '나',
    }),
    row({
      id: 'b2',
      workId: 'wb2',
      type: 'book',
      status: 'done',
      finishedDate: '2026-11-21',
      title: '다',
    }),
  ];
  const entries = calendarEntries(rows, '2026-11-01', '2026-11-30');

  it('범례 필터·회차별 개수·요약 문구', () => {
    expect(filterByType(rows, 'book').map((r) => r.id)).toEqual(['b1', 'b2']);
    expect(filterByType(rows, 'all')).toHaveLength(4);
    expect(countByType(entries.map((e) => e.record))).toEqual({ movie: 2, book: 2 });
    expect(summaryText('11월', { movie: 6, book: 3 })).toBe('11월 · 영화 6편 · 책 3권');
    expect(summaryText('11월', { movie: 0, book: 3 })).toBe('11월 · 책 3권');
    expect(summaryText('11월', { movie: 0, book: 0 })).toBe('11월 · 기록 없음');
  });

  it('날짜별 종류·기록한 날 수', () => {
    const kinds = dayKinds(entries);
    expect(kinds.get('2026-11-20')).toBe('both');
    expect(kinds.get('2026-11-03')).toBe('movie');
    expect(kinds.get('2026-11-21')).toBe('book');
    expect(recordedDayCount(entries)).toBe(3);
  });

  it('Top 5: 작품당 1개, 대표 평점순, 평점 없으면 뺌, 같은 점수는 늦은 날짜 먼저', () => {
    const ratings: Record<string, number | null> = { wm1: 4.5, wb1: null, wb2: 4.5 };
    const top = topRated(entries, (id) => ratings[id]);
    expect(top.map((t) => [t.item.workId, t.rating])).toEqual([
      ['wb2', 4.5],
      ['wm1', 4.5],
    ]);
    expect(topRated(entries, () => 3, 1)).toHaveLength(1);
  });
});

describe('읽는 중 기간 막대', () => {
  type Row = RecordState & { type: 'movie' | 'book' };
  const reading: Row = {
    ...rec({ status: 'in_progress', startedDate: '2026-10-28' }),
    type: 'book',
  };

  it('시작일이 기간 앞이어도 기간 첫날부터 오늘까지', () => {
    const cov = progressCoverage([reading], '2026-11-01', '2026-11-30', '2026-11-05');
    expect([...cov.keys()]).toEqual([
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
    expect(cov.get('2026-11-03')).toEqual(['book']);
  });

  it('완료로 바꾸면 막대가 사라짐 (§2.1)', () => {
    const { record } = applyStatusChange(reading, { to: 'done', date: '2026-11-04' });
    const done = { ...record, type: 'book' as const };
    expect(progressCoverage([done], '2026-11-01', '2026-11-30', '2026-11-05').size).toBe(0);
    expect(calendarEntries([done], '2026-11-01', '2026-11-30').map((e) => e.date)).toEqual([
      '2026-11-04',
    ]);
  });
});

describe('웹 W2 요약 칩 · W17 머리 기간', () => {
  type Row = RecordState & { type: 'movie' | 'book' };
  const row = (over: Partial<Row>): Row => ({ ...rec({}), type: 'movie', ...over });

  it('영화·책 수, 기록한 날, 평균 평점(평점 있는 회차만, 소수 첫째 자리)', () => {
    const entries = calendarEntries(
      [
        row({ id: 'a', status: 'done', finishedDate: '2026-11-03', rating: 4 }),
        row({ id: 'b', status: 'done', finishedDate: '2026-11-03', rating: 3.5 }),
        row({ id: 'c', type: 'book', status: 'in_progress', startedDate: '2026-11-10' }),
        row({ id: 'd', type: 'book', status: 'done', finishedDate: '2026-11-11', rating: 5 }),
      ],
      '2026-11-01',
      '2026-11-30',
    );
    expect(periodSummary(entries)).toEqual({ movie: 2, book: 2, days: 3, avgRating: 4.2 });
    expect(periodSummary([])).toEqual({ movie: 0, book: 0, days: 0, avgRating: null });
  });

  it('주·달·해와 꼭 같은 기간만 그 기간으로', () => {
    expect(matchPeriod('2026-11-01', '2026-11-30')).toEqual(periodOf('month', '2026-11-01'));
    expect(matchPeriod('2026-01-01', '2026-12-31')?.view).toBe('year');
    expect(matchPeriod('2026-11-22', '2026-11-28')?.view).toBe('week');
    // 일요일 시작이 아닌 7일, 최근 3개월, 한쪽만 있는 기간
    expect(matchPeriod('2026-11-23', '2026-11-29')).toBeNull();
    expect(matchPeriod('2026-09-01', '2026-11-30')).toBeNull();
    expect(matchPeriod('2026-11-01', null)).toBeNull();
    expect(matchPeriod(null, null)).toBeNull();
  });
});
