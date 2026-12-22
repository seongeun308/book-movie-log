import type { IsoDate } from './types';

/** 눈 내리는 기간인지 — 해마다 12월 15일부터 31일까지 */
export function isSnowSeason(day: IsoDate): boolean {
  const md = day.slice(5);
  return md >= '12-15' && md <= '12-31';
}
