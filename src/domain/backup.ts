/**
 * 백업 · 내보내기 (CSV · JSON) — PLANNING §4.14 "데이터 내보내기(백업)" · SCREENS 17 · 18 · W7 · W8.
 * JSON: 내 기록·리뷰·문장 카드·목표·찜과 그에 걸린 작품·판본을 빠짐없이 한 파일로 (다시 읽을 수 있는 원본).
 * CSV: 회차 1행 표 — 엑셀·구글 시트에서 바로 열리도록 UTF-8 BOM · CRLF.
 * 삭제한 것(deleted_at)은 저장소에서 이미 뺌.
 */
import { mediumLabel } from './medium';
import { statusLabel } from './status';
import type { IsoDate, RecordStatus, WorkType } from './types';

export const BACKUP_FORMAT = 'book-movie-log-backup';
export const BACKUP_VERSION = 1;

export type BackupWork = {
  id: string;
  type: WorkType;
  title: string;
  originalTitle: string | null;
  creators: { role: string; name: string }[];
  releaseDate: IsoDate | null;
  genres: string[];
  runtime: number | null;
  country: string | null;
  source: string;
  sourceId: string | null;
};

export type BackupEdition = {
  id: string;
  workId: string;
  isbn13: string | null;
  editionLabel: string | null;
  publisher: string | null;
  publishedDate: IsoDate | null;
  translator: string | null;
  pageCount: number | null;
};

export type BackupRecord = {
  id: string;
  workId: string;
  editionId: string | null;
  round: number;
  status: RecordStatus;
  plannedDate: IsoDate | null;
  startedDate: IsoDate | null;
  finishedDate: IsoDate | null;
  rating: number | null;
  medium: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type BackupReview = {
  id: string;
  recordId: string;
  oneLiner: string | null;
  body: string | null;
  hasSpoiler: boolean;
  /** 회차가 완료가 아니게 되어 숨겨진 리뷰 (§2.1) — 백업에는 그대로 넣음 */
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BackupQuote = {
  id: string;
  workId: string;
  recordId: string | null;
  text: string;
  page: number | null;
  timecode: string | null;
  character: string | null;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
};

/** month null = 올해 목표, 1~12 = 그달 목표 */
export type BackupGoal = { year: number; month: number | null; type: string; target: number };

/** 찜한 작품 — 기록과 별개 (CSV 는 회차 표라 JSON 에만) */
export type BackupFavorite = { workId: string; editionId: string | null; favoritedAt: string };

export type BackupData = {
  works: BackupWork[];
  editions: BackupEdition[];
  records: BackupRecord[];
  reviews: BackupReview[];
  quotes: BackupQuote[];
  goals: BackupGoal[];
  favorites: BackupFavorite[];
};

export type BackupJson = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  counts: {
    works: number;
    records: number;
    reviews: number;
    quotes: number;
    goals: number;
    favorites: number;
  };
} & Omit<BackupData, 'quotes'> & { quoteCards: BackupQuote[] };

/** 회차·작품 순서가 늘 같도록 정렬해 둠 (같은 데이터면 같은 파일) */
export function buildBackupJson(data: BackupData, exportedAt: string): BackupJson {
  const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const records = [...data.records].sort((a, b) =>
    a.workId < b.workId ? -1 : a.workId > b.workId ? 1 : a.round - b.round,
  );
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    counts: {
      works: data.works.length,
      records: data.records.length,
      reviews: data.reviews.length,
      quotes: data.quotes.length,
      goals: data.goals.length,
      favorites: data.favorites.length,
    },
    works: [...data.works].sort(byId),
    editions: [...data.editions].sort(byId),
    records,
    reviews: [...data.reviews].sort(byId),
    quoteCards: [...data.quotes].sort(byId),
    goals: [...data.goals].sort(
      (a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0) || a.type.localeCompare(b.type),
    ),
    favorites: [...data.favorites].sort((a, b) => (a.workId < b.workId ? -1 : 1)),
  };
}

// ───────────────────────── CSV ─────────────────────────

export const CSV_HEADER = [
  '종류',
  '제목',
  '원제',
  '감독·작가',
  '출판사',
  'ISBN',
  '회차',
  '상태',
  '예정일',
  '시작일',
  '완료일',
  '평점',
  '방식',
  '태그',
  '한 줄 기록',
  '감상평',
  '스포일러',
  '문장 카드 수',
  '기록 ID',
  '작품 ID',
] as const;

/**
 * 셀 하나 — 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감쌈.
 * 스프레드시트가 수식으로 읽지 않도록 = + - @ 로 시작하는 글자는 앞에 ' 를 붙임 (CSV 주입 방지)
 */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'boolean' ? (value ? '예' : '') : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

const BOM = '﻿';

/** 회차 1행 — 작품 제목(가나다) · 회차 순. 한 회차에 리뷰가 여럿이면 줄을 바꿔 이어 붙임 */
export function buildBackupCsv(data: BackupData): string {
  const works = new Map(data.works.map((w) => [w.id, w]));
  const editions = new Map(data.editions.map((e) => [e.id, e]));
  const reviewsByRecord = new Map<string, BackupReview[]>();
  for (const r of [...data.reviews].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) {
    const list = reviewsByRecord.get(r.recordId) ?? [];
    list.push(r);
    reviewsByRecord.set(r.recordId, list);
  }
  const quotesByWork = new Map<string, number>();
  for (const q of data.quotes) quotesByWork.set(q.workId, (quotesByWork.get(q.workId) ?? 0) + 1);

  const collator = new Intl.Collator('ko', { numeric: true });
  const rows = [...data.records].sort((a, b) => {
    const ta = works.get(a.workId)?.title ?? '';
    const tb = works.get(b.workId)?.title ?? '';
    return (
      collator.compare(ta, tb) ||
      (a.workId < b.workId ? -1 : a.workId > b.workId ? 1 : 0) ||
      a.round - b.round
    );
  });

  const lines = [CSV_HEADER.map(csvCell).join(',')];
  for (const r of rows) {
    const w = works.get(r.workId);
    const type: WorkType = w?.type ?? 'book';
    const e = r.editionId ? editions.get(r.editionId) : undefined;
    const reviews = reviewsByRecord.get(r.id) ?? [];
    const creators = (w?.creators ?? [])
      .filter((c) => c.role !== 'translator')
      .map((c) => c.name)
      .join(', ');
    const cells = [
      type === 'movie' ? '영화' : '책',
      w?.title ?? '',
      w?.originalTitle ?? null,
      creators,
      e?.publisher ?? null,
      e?.isbn13 ?? null,
      r.round,
      statusLabel(type, r.status),
      r.plannedDate,
      r.startedDate,
      r.finishedDate,
      r.rating === null ? null : r.rating.toFixed(1),
      mediumLabel(r.medium),
      r.tags.map((t) => `#${t}`).join(' '),
      reviews
        .map((v) => v.oneLiner?.trim())
        .filter(Boolean)
        .join('\n'),
      reviews
        .map((v) => v.body?.trim())
        .filter(Boolean)
        .join('\n\n'),
      reviews.some((v) => v.hasSpoiler),
      quotesByWork.get(r.workId) ?? 0,
      r.id,
      r.workId,
    ];
    lines.push(cells.map(csvCell).join(','));
  }
  return BOM + lines.join('\r\n') + '\r\n';
}

/** "book-movie-log-2026-12-07.json" */
export function backupFileName(today: IsoDate, ext: 'json' | 'csv'): string {
  return `book-movie-log-${today}.${ext}`;
}
