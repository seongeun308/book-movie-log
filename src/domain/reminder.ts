/**
 * 18 설정 '알림' — 읽는 중인 책 리마인드 · 연말 리캡 (SCREENS 18, PLANNING §4.14).
 * 서버 푸시가 아니라 기기에서 예약하는 로컬 알림. 알림 권한이 기기마다라 설정도 기기에만 저장.
 * 여기는 언제 · 어떤 책으로 · 어떤 문구로 알릴지만 정하는 순수 규칙 (예약은 lib/notifications).
 */
import { addDays, diffDays } from './date';
import type { IsoDate, RecordStatus, WorkType } from './types';

export type ReminderPrefs = {
  /** 읽는 중인 책 리마인드 (기본 끔) */
  reading: boolean;
  /** 리마인드 시각 "HH:MM" (기기 시간대) */
  time: string;
  /** 연말 리캡 알림 (기본 끔) */
  recap: boolean;
};

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  reading: false,
  time: '21:00',
  recap: false,
};

/** 고를 수 있는 리마인드 시각 */
export const REMINDER_TIMES: readonly string[] = [
  '08:00',
  '12:00',
  '18:00',
  '20:00',
  '21:00',
  '22:00',
];

/** 기록 없이 이만큼 지나면 알림 (SCREENS 18 "3일 기록 없을 때") */
export const READING_IDLE_DAYS = 3;
/** 이만큼 넘게 기록이 없는 책은 그만둔 책으로 보고 알리지 않음 (오래 방치된 '읽는 중' 때문에 알림이 쌓이지 않게) */
export const READING_STALE_DAYS = 90;
/** 한 번에 미리 잡아 두는 리마인드 수 — 앱을 열지 않아도 며칠 간격으로 몇 번은 알림 */
export const READING_REMINDER_COUNT = 3;

export function parseTime(value: string): { hour: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** "21:00" → "오후 9:00", "08:30" → "오전 8:30", "12:00" → "오후 12:00" */
export function timeLabel(value: string): string {
  const t = parseTime(value);
  if (!t) return value;
  const half = t.hour < 12 ? '오전' : '오후';
  const h = t.hour % 12 === 0 ? 12 : t.hour % 12;
  return `${half} ${h}:${String(t.minute).padStart(2, '0')}`;
}

export function parseReminderPrefs(raw: unknown): ReminderPrefs {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    reading: typeof o.reading === 'boolean' ? o.reading : DEFAULT_REMINDER_PREFS.reading,
    time: typeof o.time === 'string' && parseTime(o.time) ? o.time : DEFAULT_REMINDER_PREFS.time,
    recap: typeof o.recap === 'boolean' ? o.recap : DEFAULT_REMINDER_PREFS.recap,
  };
}

// ───────────────────────── 읽는 중인 책 ─────────────────────────

export type ReadingBook = { workId: string; title: string; lastActivity: IsoDate };

/** 리스트 행 → 리마인드 대상 (책 · 최신 회차 읽는 중). 마지막 기록일 = 회차가 마지막으로 바뀐 날 */
export function readingBooksOf(
  items: readonly {
    workId: string;
    type: WorkType;
    title: string;
    status: RecordStatus;
    lastActivityAt: string;
  }[],
  toLocalDate: (iso: string) => IsoDate,
): ReadingBook[] {
  return items
    .filter((w) => w.type === 'book' && w.status === 'in_progress')
    .map((w) => ({
      workId: w.workId,
      title: w.title,
      lastActivity: toLocalDate(w.lastActivityAt),
    }));
}

export type PlannedNotification = {
  id: string;
  date: IsoDate;
  hour: number;
  minute: number;
  title: string;
  body: string;
  /** 누르면 열 화면 (expo-router 주소) */
  url: string;
};

export const READING_REMINDER_TITLE = '읽는 중인 책, 오늘 몇 페이지 읽으셨나요?';

/**
 * 읽는 중인 책 리마인드 예약 — 기록이 가장 오래 없는 책부터.
 * - 첫 알림: 가장 오래된 책의 마지막 기록 + 3일 (이미 지났으면 오늘, 오늘 시각도 지났으면 내일)
 * - 그 뒤 3일 간격으로 count 개까지. 그날 3일이 지난 책들을 오래된 순서로 돌아가며 알림
 * - 석 달(90일) 넘게 기록이 없는 책은 그만둔 책으로 보고 뺌. 30일이 넘으면 "한 달 넘게"
 * - 읽는 중인 책이 없거나 시각이 잘못되면 없음. 기록이 바뀌면 화면이 다시 계산해 바꿔 끼움
 */
export function planReadingReminders(
  books: readonly ReadingBook[],
  today: IsoDate,
  nowMinutes: number,
  time: string,
  count = READING_REMINDER_COUNT,
): PlannedNotification[] {
  const t = parseTime(time);
  if (!t) return [];
  const sorted = books
    .filter((b) => diffDays(b.lastActivity, today) <= READING_STALE_DAYS)
    .sort(
      (a, b) =>
        a.lastActivity.localeCompare(b.lastActivity) || a.title.localeCompare(b.title, 'ko'),
    );
  const due = (b: ReadingBook) => addDays(b.lastActivity, READING_IDLE_DAYS);
  if (sorted.length === 0) return [];

  let first = due(sorted[0]) > today ? due(sorted[0]) : today;
  if (first === today && nowMinutes >= t.hour * 60 + t.minute) first = addDays(today, 1);

  const plan: PlannedNotification[] = [];
  for (let k = 0; k < count; k++) {
    const date = addDays(first, k * READING_IDLE_DAYS);
    const idle = sorted.filter((b) => due(b) <= date);
    const book = idle[k % idle.length];
    const days = diffDays(book.lastActivity, date);
    const others = idle.length > 1 ? ` 기록이 멈춘 책이 ${idle.length}권 있어요.` : '';
    plan.push({
      id: `reading-${k}`,
      date,
      hour: t.hour,
      minute: t.minute,
      title: READING_REMINDER_TITLE,
      body: `『${book.title}』 ${days < 30 ? `마지막 기록이 ${days}일 전이에요.` : '한 달 넘게 기록이 없어요.'}${others}`,
      url: `/work/${book.workId}`,
    });
  }
  return plan;
}

// ───────────────────────── 연말 리캡 ─────────────────────────

/** 연말 리캡 알림 — 12월 31일 오후 8시 */
export const RECAP_NOTIFY = { month: 12, day: 31, hour: 20, minute: 0 } as const;

/** 다음 연말 리캡 알림 — 올해 것이 지났으면 내년 */
export function planRecapNotification(today: IsoDate, nowMinutes: number): PlannedNotification {
  const year = Number(today.slice(0, 4));
  const at = (y: number) =>
    `${y}-${String(RECAP_NOTIFY.month).padStart(2, '0')}-${String(RECAP_NOTIFY.day).padStart(2, '0')}`;
  const passed =
    today > at(year) ||
    (today === at(year) && nowMinutes >= RECAP_NOTIFY.hour * 60 + RECAP_NOTIFY.minute);
  const y = passed ? year + 1 : year;
  return {
    id: 'recap',
    date: at(y),
    hour: RECAP_NOTIFY.hour,
    minute: RECAP_NOTIFY.minute,
    title: `${y}년의 기록 리캡이 준비됐어요`,
    body: '올해 본 영화와 읽은 책을 한 장씩 넘겨 보세요.',
    url: `/recap?year=${y}`,
  };
}

/** 알림 데이터의 url 이 앱 안 주소인지 — 다른 앱이 보낸 이상한 값으로 이동하지 않게 */
export function isInternalUrl(url: unknown): url is string {
  return typeof url === 'string' && /^\/[A-Za-z0-9/_\-?=&.%]*$/.test(url) && !url.startsWith('//');
}
