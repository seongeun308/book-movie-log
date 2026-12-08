// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 작품 상세 덧붙임 정보 — 책 목차 · 이 저자의 다른 책 · 영화 원작 책 (04 · W3).
 * Edge Function(work-extras)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만.
 *
 * 목차: 국립중앙도서관 ISBN 서지(seoji) BOOK_TB_CNT / BOOK_TB_CNT_URL. 출판사가 납본·CIP 때 낸 책만 있음
 *       (2026-12 표본: 인기·스테디 72권 중 7권, 2026-11 이후 신간 48권 중 19권).
 * 원작 책: TMDB 원작자(크루 Novel 등) + 카카오 제목 검색 — 제목이 같고 저자도 맞을 때만 (애매하면 없음).
 * 둘 다 works 에 저장(toc · based_on · extras_fetched_at). 카카오 결과는 영구 저장 금지(PLANNING §7.1)라
 * EXTRAS_TTL_DAYS 마다 다시 받음 — 목차가 없던 책도 그때 다시 봄(신간은 나중에 목차가 들어옴).
 */
import { normalizeTitle, splitEditionLabel, workGroupKey } from './edition.ts';
import type { SearchItem } from './search.ts';
import { compactName } from './search.ts';

/** 다시 받기 주기 (카카오 버퍼 저장 · TMDB 6개월 캐시 제한 안쪽) */
export const EXTRAS_TTL_DAYS = 30;

type ExtrasTarget = {
  type: string;
  source: string;
  sourceId: string | null;
  extrasFetchedAt: string | null;
};

/**
 * 상세를 열 때 work-extras 를 불러야 하는지 — 카카오 책(ISBN13) · TMDB 영화(숫자 id) 이고,
 * 아직 받아 보지 않았거나 EXTRAS_TTL_DAYS 가 지남. 서버도 같은 판단으로 외부 호출 여부를 정함.
 */
export function needsExtras(work: ExtrasTarget, now: Date = new Date()): boolean {
  const ok =
    (work.type === 'book' && work.source === 'kakao' && /^\d{13}$/.test(work.sourceId ?? '')) ||
    (work.type === 'movie' && work.source === 'tmdb' && /^\d+$/.test(work.sourceId ?? ''));
  if (!ok) return false;
  if (!work.extrasFetchedAt) return true;
  const at = Date.parse(work.extrasFetchedAt);
  return !Number.isFinite(at) || now.getTime() - at > EXTRAS_TTL_DAYS * 86_400_000;
}

// ───────────────────────── 목차 ─────────────────────────

/** 저장할 목차 상한 */
export const MAX_TOC_LINES = 300;
const MAX_TOC_LINE = 200;
/** 접었을 때 보여 줄 줄 수 */
export const TOC_FOLDED_LINES = 10;

/**
 * 줄바꿈 없이 붙어 온 목차("1장 살아남은 아이2장 사라진 유리창…")를 나눌 자리 —
 * 장·부 번호, CHAPTER/PART, 프롤로그·에필로그 같은 머리말 앞 (숫자 중간은 아님)
 */
const HEADING_BREAK =
  /(?<![\d제])(?=(?:제\s*)?\d{1,3}\s*[장부편]\s)|(?=(?:CHAPTER|Chapter|PART|Part)\s*\d)|(?<=\S)(?=(?:프롤로그|에필로그|들어가며|나가며|들어가는 글|나오는 글|머리말|맺음말|옮긴이의 말|작가의 말|감사의 말)(?:\s|$|[:_-]))/gu;

/**
 * seoji 목차 원문 → 저장할 목차 텍스트. 줄마다 한 항목, 들여 쓴 줄은 앞에 공백 두 칸(하위 항목).
 * HTML 줄바꿈·태그·엔티티 정리, 빈 줄·중복 공백 제거. 두 줄이 안 되면(의미 없는 목차) null.
 */
export function normalizeToc(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\r\n?/g, '\n')
    .replace(/　/g, '  ');
  if (!text.includes('\n')) text = text.replace(HEADING_BREAK, '\n');
  const lines: string[] = [];
  for (const line of text.split('\n')) {
    const body = line.trim().replace(/\s+/g, ' ');
    if (!body) continue;
    const indented = /^(?: {2,}|\t)/.test(line);
    lines.push((indented ? '  ' : '') + body.slice(0, MAX_TOC_LINE));
    if (lines.length >= MAX_TOC_LINES) break;
  }
  return lines.length >= 2 ? lines.join('\n') : null;
}

export type TocLine = { text: string; depth: 0 | 1 };

/** 저장된 목차 → 화면 줄 (앞 공백 두 칸이면 하위 항목) */
export function tocLines(toc: string | null | undefined): TocLine[] {
  if (!toc) return [];
  return toc
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => ({ text: l.trim(), depth: l.startsWith('  ') ? 1 : 0 }));
}

// ───────────────────────── 이 저자의 다른 책 ─────────────────────────

/** "이 저자의 다른 책" 최대 권수 */
export const MAX_RELATED_BOOKS = 8;

export type CurrentBook = {
  workId: string;
  title: string;
  authors: readonly string[];
  /** 이 작품의 판본 ISBN 들 */
  isbns: readonly string[];
};

/**
 * 저자 상세(author 함수)의 저서에서 지금 책을 뺀 다른 책 — 같은 책의 다른 판본(묶기 키 · ISBN · 기록한 작품)은 빼고,
 * 같은 책은 한 권(기록한 판본 → 기본판 → 첫 결과), 들어온 순서(전거: 최근 출간 순, 이름: 카카오 정확도 순)대로 max 권.
 */
export function otherBooksByAuthor(
  books: readonly SearchItem[],
  current: CurrentBook,
  max = MAX_RELATED_BOOKS,
): SearchItem[] {
  const currentKey = workGroupKey(current.title, current.authors);
  const currentTitle = normalizeTitle(current.title);
  const isbns = new Set(current.isbns);
  const groups = new Map<string, SearchItem[]>();
  for (const b of books) {
    if (b.type !== 'book') continue;
    if (b.recorded?.workId === current.workId || b.otherEdition?.workId === current.workId)
      continue;
    if ((b.isbn13 && isbns.has(b.isbn13)) || isbns.has(b.sourceId)) continue;
    // 저자 표기가 달라도(전거 저서는 저자 이름이 비어 올 수 있음) 제목이 같으면 같은 책
    if (b.groupKey === currentKey || normalizeTitle(b.title) === currentTitle) continue;
    const key = b.groupKey ? `group:${b.groupKey}` : b.key;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  return [...groups.values()]
    .slice(0, max)
    .map((g) => g.find((i) => i.recorded) ?? g.find((i) => !i.editionLabel) ?? g[0]);
}

// ───────────────────────── 영화 원작 책 ─────────────────────────

/** 원작자로 보는 TMDB 크루 직무 (Story · Characters 는 감독·각본가인 경우가 많아 뺌) */
export const SOURCE_JOBS = [
  'Novel',
  'Book',
  'Short Story',
  'Original Story',
  'Author',
  'Comic Book',
  'Graphic Novel',
  'Novella',
] as const;

/** TMDB 키워드가 책·만화 원작임을 말하는지 ("based on novel or book", "based on manga" …) */
export function isBookSourceKeyword(name: string): boolean {
  return /^based on .*(novel|book|short story|novella|manga|comic|graphic novel|webtoon|memoir)/i.test(
    name.trim(),
  );
}

export type SourceAuthor = { id: number; name: string };

/**
 * 원작이 책인 영화의 원작자 — 크루 중 SOURCE_JOBS 직무인 사람(같은 사람 한 번).
 * 키워드가 책 원작을 말하지 않으면 Novel · Book 직무가 있을 때만 (원작 소설이 확실한 경우).
 */
export function sourceAuthors(
  keywords: readonly string[],
  crew: readonly { id?: number | null; job?: string | null; name?: string | null }[],
): SourceAuthor[] {
  const byKeyword = keywords.some(isBookSourceKeyword);
  const jobs: readonly string[] = byKeyword ? SOURCE_JOBS : ['Novel', 'Book'];
  const out: SourceAuthor[] = [];
  for (const c of crew) {
    const name = (c.name ?? '').trim();
    if (!name || !c.id || !jobs.includes(c.job ?? '')) continue;
    if (out.some((o) => o.id === c.id)) continue;
    out.push({ id: c.id, name });
  }
  return out;
}

/** 권 표시 — "듄 1", "토지 3권", "남한산성 상" 은 같은 제목으로 봄 */
const VOLUME_SUFFIX = /^(?:제?(\d{1,2})(?:권|부)?|([상중하]))$/u;
const VOLUME_WORD: Record<string, number> = { 상: 1, 중: 2, 하: 3 };

export type TitleMatch = {
  /** 맞은 영화 제목의 자리 (0: 한국어 제목, 1: 원제) */
  titleIndex: number;
  /** 권 표시가 붙었으면 몇 권 (상·중·하 = 1·2·3) */
  volume: number | null;
};

/** 책 제목이 영화 제목(한국어 · 원제) 중 하나와 같은지 — 정규화 후 같거나, 권 표시만 더 붙음 */
export function titleMatch(
  bookTitle: string,
  movieTitles: readonly (string | null)[],
): TitleMatch | null {
  const b = normalizeTitle(bookTitle);
  if (!b) return null;
  for (const [titleIndex, t] of movieTitles.entries()) {
    const m = t ? normalizeTitle(t) : '';
    if (!m) continue;
    if (b === m) return { titleIndex, volume: null };
    const vol = b.startsWith(m) ? VOLUME_SUFFIX.exec(b.slice(m.length)) : null;
    if (vol) return { titleIndex, volume: vol[1] ? Number(vol[1]) : VOLUME_WORD[vol[2]] };
  }
  return null;
}

export const isSameTitle = (bookTitle: string, movieTitles: readonly (string | null)[]) =>
  titleMatch(bookTitle, movieTitles) !== null;

/** 책 저자 중 원작자 이름(TMDB 이름 · 다른 이름들)과 같은 사람이 있는지 — 공백·문장부호 무시, 정확히 같아야 함 */
export function hasSourceAuthor(
  bookAuthors: readonly string[],
  sourceNames: readonly string[],
): boolean {
  const names = new Set(sourceNames.map(compactName).filter((n) => n.length >= 2));
  return bookAuthors.some((a) => names.has(compactName(a)));
}

/** 저장하는 원작 책 (카카오 — 30일마다 다시 받음) */
export type BasedOnBook = {
  isbn13: string;
  title: string;
  authors: string[];
  translators: string[];
  publisher: string | null;
  date: string | null;
  coverUrl: string | null;
  groupKey: string;
};

/** 원작 책 최대 권수 (같은 책 다른 판본은 한 권으로) */
export const MAX_BASED_ON = 3;

/**
 * 카카오 제목 검색 결과에서 원작 책을 고름 — 제목이 같고(titleMatch) 저자가 원작자와 맞는(hasSourceAuthor) 책만.
 * - 한국어 제목이 맞는 책이 있으면 원제로만 맞은 책(원서)은 뺌
 * - 여러 권짜리는 1권(상)만 ("해리 포터와 마법사의 돌 2", "듄 2" 는 뺌)
 * - 같은 책(영화 제목 + 첫 저자)은 먼저 나온 판본 하나. 각본집·화보집 같은 영화 책은 제목이 달라 걸러짐
 */
export function pickSourceBooks(
  candidates: readonly Omit<BasedOnBook, 'groupKey'>[],
  movieTitles: readonly (string | null)[],
  sourceNames: readonly string[],
  max = MAX_BASED_ON,
): BasedOnBook[] {
  const matched = candidates.flatMap((c) => {
    if (!/^\d{13}$/.test(c.isbn13) || !hasSourceAuthor(c.authors, sourceNames)) return [];
    const m = titleMatch(c.title, movieTitles);
    if (!m || (m.volume !== null && m.volume > 1)) return [];
    const title = movieTitles[m.titleIndex] ?? c.title;
    return [{ c, m, groupKey: workGroupKey(title, c.authors) }];
  });
  const best = Math.min(...matched.map((x) => x.m.titleIndex));
  const out: BasedOnBook[] = [];
  for (const { c, m, groupKey } of matched) {
    if (m.titleIndex !== best || out.some((o) => o.groupKey === groupKey)) continue;
    out.push({ ...c, groupKey });
    if (out.length >= max) break;
  }
  return out;
}

/** 저장된 based_on jsonb → 항목 (모양이 다르면 버림) */
export function parseBasedOn(value: unknown): BasedOnBook[] {
  if (!Array.isArray(value)) return [];
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  return value.flatMap((v): BasedOnBook[] => {
    const isbn13 = str(v?.isbn13);
    const title = str(v?.title);
    if (!isbn13 || !/^\d{13}$/.test(isbn13) || !title) return [];
    const authors = strs(v.authors);
    return [
      {
        isbn13,
        title,
        authors,
        translators: strs(v.translators),
        publisher: str(v.publisher),
        date: str(v.date),
        coverUrl: str(v.coverUrl),
        groupKey: str(v.groupKey) ?? workGroupKey(title, authors),
      },
    ];
  });
}

/** 내 책 기록 (domain/person MineWork 와 같은 모양 — 필요한 칸만) */
type MineBook = {
  workId: string;
  title: string;
  sourceId: string | null;
  creators: readonly { role: string; name: string }[];
  status: 'planned' | 'in_progress' | 'done';
};

/**
 * 원작 책 → 화면 카드(SearchItem). 내가 기록한 책이면(작품 ISBN 또는 묶기 키가 같음) 상태 배지 —
 * 회차·판본은 알 수 없어 1회차로. 누르면 검색 결과와 같은 흐름(저장 → 상세 / 기록)
 */
export function basedOnItems(
  books: readonly BasedOnBook[],
  mine: readonly MineBook[],
): SearchItem[] {
  return books.map((b) => {
    const key = workGroupKey(b.title, b.authors);
    const found = mine.find(
      (m) =>
        m.sourceId === b.isbn13 ||
        workGroupKey(
          m.title,
          m.creators.filter((c) => c.role === 'author').map((c) => c.name),
        ) === key,
    );
    return {
      key: `book:${b.isbn13}`,
      type: 'book',
      source: 'kakao',
      sourceId: b.isbn13,
      title: splitEditionLabel(b.title).title,
      editionLabel: splitEditionLabel(b.title).editionLabel,
      originalTitle: null,
      creators: b.authors,
      translators: b.translators,
      publisher: b.publisher,
      date: b.date,
      coverUrl: b.coverUrl,
      isbn13: b.isbn13,
      groupKey: key,
      recorded: found
        ? { workId: found.workId, status: found.status, round: 1, editionId: null }
        : null,
      otherEdition: null,
    };
  });
}
