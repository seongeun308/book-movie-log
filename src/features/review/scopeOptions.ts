import type { SearchScope } from '@/domain/search';

/** 19 · 20 · W14 · W15 범위 전환 (전체/영화/책) */
export const SCOPE_OPTIONS = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: SearchScope; label: string }[];
