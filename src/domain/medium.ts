/**
 * 관람 · 독서 방식 (records.medium) — PLANNING §4.14 "관람 장소/방식" · §5 Record.medium.
 * 허용 값은 DB check 제약(records_medium_check)과 같아야 함 — 한쪽을 바꾸면 다른 쪽도.
 */
import type { WorkType } from './types';

export type Medium = 'theater' | 'ott' | 'tv' | 'paper' | 'ebook' | 'audio';

export const MEDIUMS_BY_TYPE: Record<WorkType, readonly Medium[]> = {
  movie: ['theater', 'ott', 'tv'],
  book: ['paper', 'ebook', 'audio'],
};

/** DB check 와 같은 목록 */
export const ALL_MEDIUMS: readonly Medium[] = [...MEDIUMS_BY_TYPE.movie, ...MEDIUMS_BY_TYPE.book];

export const MEDIUM_LABEL: Record<Medium, string> = {
  theater: '극장',
  ott: 'OTT',
  tv: 'TV · 디스크',
  paper: '종이책',
  ebook: '전자책',
  audio: '오디오북',
};

/** 시트 제목 — "어디서 봤나요" / "어떻게 읽었나요" */
export const MEDIUM_TITLE: Record<WorkType, string> = {
  movie: '본 곳',
  book: '읽은 방식',
};

export function isMedium(v: unknown): v is Medium {
  return typeof v === 'string' && (ALL_MEDIUMS as readonly string[]).includes(v);
}

/** DB 값 → 이 종류에 맞는 방식만 (영화에 '종이책' 같은 값은 없는 것으로) */
export function mediumFor(type: WorkType, value: string | null | undefined): Medium | null {
  return isMedium(value) && MEDIUMS_BY_TYPE[type].includes(value) ? value : null;
}

export function mediumLabel(value: string | null | undefined): string | null {
  return isMedium(value) ? MEDIUM_LABEL[value] : null;
}
