import { toIsoDate } from '@/domain/date';
import type { IsoDate } from '@/domain/types';

/** 기기 시간대 기준 오늘 (YYYY-MM-DD) */
export function today(): IsoDate {
  return toIsoDate(new Date());
}
