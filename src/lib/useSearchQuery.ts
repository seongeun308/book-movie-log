import { useState } from 'react';

import { readySearchQuery, SEARCH_DEBOUNCE_MS } from '@/domain/search';

import { useDebouncedValue } from './useDebouncedValue';

/**
 * 검색 입력칸 글자 → 보낼 검색어 (03 검색 · 웹 상단 미리보기).
 * 입력이 SEARCH_DEBOUNCE_MS 멈추면 내보내고, 마지막 글자가 조합 중인 한글 자모면 이전 검색어를 유지,
 * 너무 짧으면 '' (domain/search readySearchQuery).
 */
export function useSearchQuery(text: string): string {
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const next = readySearchQuery(debounced);
  const [last, setLast] = useState(next ?? '');
  if (next !== null && next !== last) setLast(next);
  return next ?? last;
}
