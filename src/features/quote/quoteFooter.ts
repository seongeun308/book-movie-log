import { quoteLocation, type QuoteItem } from '@/domain/quote';
import type { WorkType } from '@/domain/types';
import { createdDate } from '@/lib/date';

/** 카드 아래 줄: "p. 123 · 2회차 · 2026.12.06" */
export function quoteFooter(type: WorkType, q: QuoteItem, withRound = true): string {
  return [
    quoteLocation(type, q),
    withRound && q.round ? `${q.round}회차` : null,
    createdDate(q.createdAt),
  ]
    .filter(Boolean)
    .join(' · ');
}
