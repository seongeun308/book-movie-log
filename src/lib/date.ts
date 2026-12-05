import { toIsoDate } from '@/domain/date';
import { formatDotDate } from '@/domain/detail';
import type { IsoDate } from '@/domain/types';

/** 기기 시간대 기준 오늘 (YYYY-MM-DD) */
export function today(): IsoDate {
  return toIsoDate(new Date());
}

/** timestamptz(작성 시각) → "2026.12.06" (기기 시간대) */
export function createdDate(createdAt: string): string {
  return formatDotDate(toIsoDate(new Date(createdAt)));
}
