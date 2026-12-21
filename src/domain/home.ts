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

export function monthTitle(month: number): string {
  return `${month}월, ${MONTH_TITLES[(month - 1 + 12) % 12]}`;
}

type MonthRecord = { type: WorkType; status: RecordStatus };

/** W1 이번 달 책 · 영화 카드 — 그 갈래 기록(회차) 목록과 그중 완료 수. 목록은 날짜 최신순 */
export function monthByType<T extends MonthRecord>(
  entries: readonly { date: IsoDate; record: T }[],
  type: WorkType,
): { items: T[]; total: number; done: number } {
  const items = entries
    .filter((e) => e.record.type === type)
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : b.i - a.i))
    .map(({ e }) => e.record);
  return { items, total: items.length, done: items.filter((r) => r.status === 'done').length };
}

/** W1 이번 달 기록 — 처음 펼쳐 둘 날: 오늘까지 중 기록이 있는 가장 최근 날, 없으면 오늘 */
export function initialDay(recordedDates: Iterable<IsoDate>, today: IsoDate): IsoDate {
  let best: IsoDate | null = null;
  for (const d of recordedDates) if (d <= today && (!best || d > best)) best = d;
  return best ?? today;
}
