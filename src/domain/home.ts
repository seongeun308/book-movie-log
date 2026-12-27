/**
 * 웹 W1 홈 — 인사 문구 · 최근 완료 표지 한 줄.
 */
import type { IsoDate, RecordStatus, WorkType } from './types';

/** "이번 달 책 5권, 영화 7편" (회차 기준, 02 이번 달 기록과 같은 수) */
export function monthGreeting(counts: { movie: number; book: number }): string {
  return `이번 달 책 ${counts.book}권, 영화 ${counts.movie}편`;
}

/** 최근에 완료한 작품 — 최신 회차가 완료이고 날짜가 있는 것, 완료일 최신순 (같으면 원래 순서) */
export function recentDone<T extends { status: RecordStatus; statusDate: IsoDate | null }>(
  items: readonly T[],
  limit: number,
): T[] {
  return items
    .filter((it) => it.status === 'done' && it.statusDate)
    .map((it, i) => ({ it, i }))
    .sort(
      (a, b) =>
        (a.it.statusDate! < b.it.statusDate! ? 1 : a.it.statusDate! > b.it.statusDate! ? -1 : 0) ||
        a.i - b.i,
    )
    .slice(0, limit)
    .map((x) => x.it);
}

/** W1 머리 — 달마다 다른 한 줄 (12월: "12월, 한 해를 마무리하며") */
const MONTH_TITLES = [
  '새해 첫 페이지를 펼치며',
  '짧은 달을 길게 읽으며',
  '봄의 첫 장을 넘기며',
  '꽃 피는 계절의 이야기',
  '초록이 짙어지는 날들',
  '한 해의 절반에서',
  '긴 여름밤의 이야기',
  '한여름의 그늘 아래',
  '선선한 바람과 함께',
  '깊어 가는 가을의 책장',
  '한 해의 끝자락에서',
  '한 해를 마무리하며',
] as const;

/** 그 달의 포인트 문구만 ("한 해를 마무리하며") — 머리에서 "12월," 보다 크게 */
export function monthPhrase(month: number): string {
  return MONTH_TITLES[(month - 1 + 12) % 12];
}

export function monthTitle(month: number): string {
  return `${month}월, ${monthPhrase(month)}`;
}

const WEEKDAY_NAMES = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

/** "2026-12-21" → "일요일" */
export function weekdayName(date: IsoDate): string {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** 고른 날 앞뒤로 기록이 있는 날 (오늘 이후는 뺌) — 날짜 목록의 ‹ › */
export function neighborDays(
  recordedDates: Iterable<IsoDate>,
  day: IsoDate,
  today: IsoDate,
): { prev: IsoDate | null; next: IsoDate | null } {
  let prev: IsoDate | null = null;
  let next: IsoDate | null = null;
  for (const d of recordedDates) {
    if (d > today) continue;
    if (d < day && (!prev || d > prev)) prev = d;
    if (d > day && (!next || d < next)) next = d;
  }
  return { prev, next };
}

type MonthRecord = { type: WorkType; status: RecordStatus };

/** W1 이번 달 책 · 영화 카드 — 그 갈래 기록(회차) 목록과 그중 완료 수. 목록은 완료 먼저, 그 안에서 날짜 최신순 */
export function monthByType<T extends MonthRecord>(
  entries: readonly { date: IsoDate; record: T }[],
  type: WorkType,
): { items: T[]; total: number; done: number } {
  const items = entries
    .filter((e) => e.record.type === type)
    .map((e, i) => ({ e, i }))
    .sort(
      (a, b) =>
        Number(b.e.record.status === 'done') - Number(a.e.record.status === 'done') ||
        (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : b.i - a.i),
    )
    .map(({ e }) => e.record);
  return { items, total: items.length, done: items.filter((r) => r.status === 'done').length };
}

/** W1 이번 달 기록 — 처음 펼쳐 둘 날: 오늘까지 중 기록이 있는 가장 최근 날, 없으면 오늘 */
export function initialDay(recordedDates: Iterable<IsoDate>, today: IsoDate): IsoDate {
  let best: IsoDate | null = null;
  for (const d of recordedDates) if (d <= today && (!best || d > best)) best = d;
  return best ?? today;
}

/** 끝낸 회차를 앞에 (나머지 순서는 그대로) — 달력 칸은 하루에 표지 하나만 보임 */
export function doneFirst<T extends { status: RecordStatus }>(
  entries: readonly { date: IsoDate; record: T }[],
): { date: IsoDate; record: T }[] {
  const done = (e: { record: T }) => Number(e.record.status === 'done');
  return [...entries].sort((a, b) => done(b) - done(a));
}
