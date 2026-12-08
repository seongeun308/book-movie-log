import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REMINDER_PREFS,
  isInternalUrl,
  parseReminderPrefs,
  parseTime,
  planReadingReminders,
  planRecapNotification,
  readingBooksOf,
  timeLabel,
} from './reminder';

const book = (workId: string, title: string, lastActivity: string) => ({
  workId,
  title,
  lastActivity,
});

describe('설정 읽기', () => {
  it('기본은 모두 끔, 오후 9시', () => {
    expect(parseReminderPrefs(null)).toEqual(DEFAULT_REMINDER_PREFS);
    expect(DEFAULT_REMINDER_PREFS).toEqual({ reading: false, time: '21:00', recap: false });
  });

  it('잘못된 값은 기본값', () => {
    expect(parseReminderPrefs({ reading: 'y', time: '25:00', recap: 1 })).toEqual(
      DEFAULT_REMINDER_PREFS,
    );
    expect(parseReminderPrefs({ reading: true, time: '08:00', recap: true })).toEqual({
      reading: true,
      time: '08:00',
      recap: true,
    });
  });

  it('시각 글자', () => {
    expect(parseTime('9:00')).toBeNull();
    expect(timeLabel('21:00')).toBe('오후 9:00');
    expect(timeLabel('08:30')).toBe('오전 8:30');
    expect(timeLabel('12:00')).toBe('오후 12:00');
    expect(timeLabel('00:00')).toBe('오전 12:00');
  });
});

describe('readingBooksOf', () => {
  it('읽는 중인 책만', () => {
    const items = [
      {
        workId: 'a',
        type: 'book',
        title: 'A',
        status: 'in_progress',
        lastActivityAt: '2026-12-01T10:00:00Z',
      },
      {
        workId: 'b',
        type: 'book',
        title: 'B',
        status: 'done',
        lastActivityAt: '2026-12-01T10:00:00Z',
      },
      {
        workId: 'c',
        type: 'movie',
        title: 'C',
        status: 'in_progress',
        lastActivityAt: '2026-12-01T10:00:00Z',
      },
    ] as const;
    expect(readingBooksOf(items, (iso) => iso.slice(0, 10))).toEqual([
      book('a', 'A', '2026-12-01'),
    ]);
  });
});

describe('planReadingReminders', () => {
  const NOON = 12 * 60;

  it('읽는 중인 책이 없으면 없음', () => {
    expect(planReadingReminders([], '2026-12-09', NOON, '21:00')).toEqual([]);
  });

  it('마지막 기록 + 3일 그 시각에 첫 알림, 그 뒤 3일 간격', () => {
    const plan = planReadingReminders(
      [book('a', '소년이 온다', '2026-12-08')],
      '2026-12-09',
      NOON,
      '21:00',
    );
    expect(plan.map((p) => p.date)).toEqual(['2026-12-11', '2026-12-14', '2026-12-17']);
    expect(plan[0]).toMatchObject({ hour: 21, minute: 0, url: '/work/a' });
    expect(plan[0].title).toBe('읽는 중인 책, 오늘 몇 페이지 읽으셨나요?');
    expect(plan[0].body).toBe('『소년이 온다』 마지막 기록이 3일 전이에요.');
    expect(plan[1].body).toContain('6일 전');
  });

  it('이미 3일이 지났으면 오늘, 오늘 시각이 지났으면 내일', () => {
    const books = [book('a', 'A', '2026-12-01')];
    expect(planReadingReminders(books, '2026-12-09', NOON, '21:00')[0].date).toBe('2026-12-09');
    expect(planReadingReminders(books, '2026-12-09', 21 * 60, '21:00')[0].date).toBe('2026-12-10');
  });

  it('기록이 가장 오래 없는 책부터, 그날 3일 지난 책끼리 돌아가며', () => {
    const books = [
      book('new', '최근 책', '2026-12-08'),
      book('old', '오래된 책', '2026-12-01'),
      book('mid', '중간 책', '2026-12-05'),
    ];
    const plan = planReadingReminders(books, '2026-12-09', NOON, '20:00');
    // 12-09: old·mid 가 3일 지남 → old. 12-12: 셋 다 → 두 번째 mid. 12-15: 세 번째 new
    expect(plan.map((p) => [p.date, p.url])).toEqual([
      ['2026-12-09', '/work/old'],
      ['2026-12-12', '/work/mid'],
      ['2026-12-15', '/work/new'],
    ]);
    expect(plan[0].body).toBe(
      '『오래된 책』 마지막 기록이 8일 전이에요. 기록이 멈춘 책이 2권 있어요.',
    );
  });

  it('시각이 잘못되면 없음', () => {
    expect(planReadingReminders([book('a', 'A', '2026-12-01')], '2026-12-09', NOON, 'x')).toEqual(
      [],
    );
  });
});

describe('planRecapNotification', () => {
  it('올해 12월 31일 오후 8시', () => {
    const n = planRecapNotification('2026-12-09', 600);
    expect(n).toMatchObject({ date: '2026-12-31', hour: 20, minute: 0, url: '/recap?year=2026' });
    expect(n.title).toBe('2026년의 기록 리캡이 준비됐어요');
  });

  it('지났으면 내년', () => {
    expect(planRecapNotification('2026-12-31', 20 * 60).date).toBe('2027-12-31');
    expect(planRecapNotification('2026-12-31', 19 * 60).date).toBe('2026-12-31');
  });
});

describe('isInternalUrl', () => {
  it('앱 안 주소만', () => {
    expect(isInternalUrl('/work/0193-abc')).toBe(true);
    expect(isInternalUrl('/recap?year=2026')).toBe(true);
    expect(isInternalUrl('https://evil.example')).toBe(false);
    expect(isInternalUrl('//evil.example')).toBe(false);
    expect(isInternalUrl(3)).toBe(false);
  });
});

describe('오래 멈춘 책', () => {
  it('석 달 넘게 기록이 없는 책은 빼고, 한 달이 넘으면 "한 달 넘게"', () => {
    const books = [
      { workId: 'stale', title: '그만둔 책', lastActivity: '2019-01-28' },
      { workId: 'month', title: '쉬는 책', lastActivity: '2026-10-20' },
    ];
    const plan = planReadingReminders(books, '2026-12-09', 600, '21:00');
    expect(plan.every((p) => p.url === '/work/month')).toBe(true);
    expect(plan[0].body).toBe('『쉬는 책』 한 달 넘게 기록이 없어요.');
  });

  it('모두 오래 멈췄으면 알림 없음', () => {
    expect(
      planReadingReminders(
        [{ workId: 'a', title: 'A', lastActivity: '2026-01-01' }],
        '2026-12-09',
        600,
        '21:00',
      ),
    ).toEqual([]);
  });
});
