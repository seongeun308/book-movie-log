import { useMemo, useState } from 'react';

import {
  calendarEntries,
  countByType,
  dayKinds,
  periodOf,
  type CalendarItem,
} from '@/domain/calendar';
import { dailyIndex, nextRandomIndex } from '@/domain/stats';
import type { IsoDate } from '@/domain/types';
import { useCalendarItems } from '@/queries/calendar';
import { useAllQuotes } from '@/queries/reviews';

const NO_ITEMS: readonly CalendarItem[] = [];

/** 02 · W1 이번 달 기록 — 날짜별 원 색과 영화·책 수 (회차 기준) */
export function useThisMonth(today: IsoDate) {
  const period = periodOf('month', today);
  const query = useCalendarItems(period.from, period.to);
  const items = query.data ?? NO_ITEMS;
  const { entries, kinds, counts } = useMemo(() => {
    const entries = calendarEntries(items, period.from, period.to);
    return { entries, kinds: dayKinds(entries), counts: countByType(entries.map((e) => e.record)) };
  }, [items, period.from, period.to]);
  return {
    /** 이번 달 회차들, 날짜순 (웹 W1 책 · 영화 카드와 날짜별 목록) */
    entries,
    kinds,
    counts,
    loaded: !!query.data,
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  };
}

/** 02 · W1 오늘의 문장 — 기본은 그날의 카드, 누르면 다른 카드 (같은 날·같은 개수일 때만 유지) */
export function useTodayQuote(today: IsoDate) {
  const quotes = useAllQuotes();
  const data = quotes.data;
  const count = data?.length ?? 0;
  const key = `${today}:${count}`;
  const [tapped, setTapped] = useState<{ key: string; index: number } | null>(null);
  const index = tapped?.key === key ? tapped.index : dailyIndex(today, count);
  const quote = data && index >= 0 ? data[index] : undefined;
  const next = () => setTapped({ key, index: nextRandomIndex(index, count) });
  return { quote, next };
}
