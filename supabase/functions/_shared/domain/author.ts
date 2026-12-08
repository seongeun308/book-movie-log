// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 책 저자 인물 상세 (28 · W21 2차) — 국립중앙도서관 LOD 저자 전거(KAC…)로 동명이인을 구분.
 * Edge Function(import-work · author)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만 (같은 폴더 import 만).
 *
 * 전거가 있으면 전거번호로, 없으면 이름으로 (이름 기반은 "동명이인이 섞여 있을 수 있어요" 안내).
 */
import { normalizeAuthor, normalizeTitle, toIsbn13 } from './edition.ts';
import type { InfoSource, MineWork, PersonMine, PersonWork } from './person.ts';
import { summarizeMine } from './person.ts';
import { compactName, nameMatch, type SearchItem } from './search.ts';
import { type CreatorEntry, isKacId } from './workInfo.ts';

// ───────────────────────── 저장: ISBN → 저자 전거 ─────────────────────────

/** LOD `?b bibo:isbn "<ISBN>" ; dcterms:creator ?a` 한 줄 — 지은이·옮긴이 구분이 없음 */
export type LodCreator = { kac: string; label: string };

/**
 * 카카오 저자(순서대로)마다 전거번호 — 못 붙이면 null.
 *   1. 카카오 옮긴이와 이름이 같은 항목은 뺌 (사피엔스의 조현욱)
 *   2. 남은 수가 저자 수와 같을 때만 붙임 (선집·공저처럼 다르면 전부 null)
 *   3. 이름이 같은 짝을 먼저, 나머지는 순서대로 (외국 저자 label 은 "Harari, Yuval Noah" 라 이름 비교가 안 됨)
 */
export function matchAuthorities(
  authors: readonly string[],
  translators: readonly string[],
  lod: readonly LodCreator[],
): (string | null)[] {
  const none = authors.map(() => null);
  if (!authors.length) return [];
  const translatorKeys = new Set(translators.map(compactName).filter(Boolean));
  const seen = new Set<string>();
  const rest = lod.filter((c) => {
    if (!isKacId(c.kac) || seen.has(c.kac)) return false;
    seen.add(c.kac);
    return !translatorKeys.has(compactName(c.label));
  });
  if (rest.length !== authors.length) return none;

  const out: (string | null)[] = [...none];
  const left = [...rest];
  authors.forEach((name, i) => {
    const j = left.findIndex((c) => compactName(c.label) === compactName(name));
    if (j >= 0) out[i] = left.splice(j, 1)[0].kac;
  });
  authors.forEach((_, i) => {
    if (out[i] === null) out[i] = left.shift()?.kac ?? null;
  });
  return out;
}

/**
 * creators 의 저자 항목에 전거번호를 순서대로 붙임. 다른 역할은 그대로.
 * 전거가 없으면 kac: null + 조회 시각(kacCheckedAt) + 연속으로 없던 횟수(kacMisses) —
 * 간격이 지나면 다시 조회 (workInfo isKacRecheckDue). 전거가 생기면 조회 기록은 지움
 */
export function withAuthorities(
  creators: readonly CreatorEntry[],
  kacs: readonly (string | null)[],
  now: Date,
): CreatorEntry[] {
  let i = 0;
  return creators.map((c) => {
    if (c.role !== 'author') return c;
    const kac = kacs[i++] ?? null;
    const { kacCheckedAt: _at, kacMisses: _n, ...rest } = c;
    if (kac) return { ...rest, kac };
    const misses = c.kac === null ? (c.kacMisses ?? 1) + 1 : 1;
    return { ...rest, kac: null, kacCheckedAt: now.toISOString(), kacMisses: misses };
  });
}

// ───────────────────────── 검색 저자 바로가기 → 전거 ─────────────────────────

/** 바로가기 전거를 확인할 책 수 (앞에서부터) */
export const SHORTCUT_BOOKS = 3;

/** 검색 저자 바로가기 대상 이름 — 저자 이름이 검색어와 정확히 같은 첫 결과 (searchedPeople 과 같은 조건) */
export function shortcutAuthorName(items: readonly SearchItem[], query: string): string | null {
  const hit = items.find(
    (i) => i.matchedPerson?.role === 'author' && nameMatch(i.matchedPerson.name, query) === 'exact',
  );
  return hit?.matchedPerson?.name ?? null;
}

/** 이 이름이 저자로 붙어 찾은 책 ISBN — 앞에서부터 max 권 */
export function shortcutAuthorIsbns(
  items: readonly SearchItem[],
  name: string,
  max = SHORTCUT_BOOKS,
): string[] {
  const key = compactName(name);
  const out: string[] = [];
  for (const i of items) {
    const p = i.matchedPerson;
    if (i.type !== 'book' || !i.isbn13 || p?.role !== 'author' || compactName(p.name) !== key)
      continue;
    if (!out.includes(i.isbn13)) out.push(i.isbn13);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * 저장된 작품의 저자 항목에서 이 이름의 전거 — 문자열 = 전거, null = 조회했지만 없음 또는 이름이 없음,
 * undefined = 아직 조회 전(모름)
 */
export function storedAuthorKac(
  creators: readonly { role: string; name: string; kac?: unknown }[],
  name: string,
): string | null | undefined {
  const key = normalizeAuthor(name);
  const c = creators.find((x) => x.role === 'author' && normalizeAuthor(x.name) === key);
  if (!c) return null;
  if (c.kac === undefined) return undefined;
  return isKacId(c.kac) ? c.kac : null;
}

/** LOD(ISBN)로 받은 이 책 지은이 전거 중 이 이름 자리의 전거 (matchAuthorities 로 옮긴이 빼고 짝지음) */
export function lodAuthorKac(
  authors: readonly string[],
  translators: readonly string[],
  lod: readonly LodCreator[],
  name: string,
): string | null {
  const key = normalizeAuthor(name);
  const i = authors.findIndex((a) => normalizeAuthor(a) === key);
  if (i < 0) return null;
  return matchAuthorities(authors, translators, lod)[i] ?? null;
}

/**
 * 바로가기에 쓸 전거 — 책마다 찾은 전거(이 이름의 저서 자리)가 하나로 모일 때만.
 * 서로 다른 전거가 나오면 동명이인이 섞인 결과라 null(이름 기반 그대로). 하나도 없어도 null.
 * null/undefined(전거 없음·모름)인 책은 판단에서 뺌 — 그 책이 다른 사람 책일 수는 있지만
 * 이름 기반 페이지도 같은 책을 보여 주므로 전거 페이지가 더 좁고 정확함.
 */
export function resolveShortcutKac(found: readonly (string | null | undefined)[]): string | null {
  const kacs = new Set(found.filter((k): k is string => isKacId(k)));
  return kacs.size === 1 ? [...kacs][0] : null;
}

/** 이 이름이 저자로 붙은 결과의 matchedPerson 에 전거를 붙임 (바로가기가 전거 페이지로) */
export function withShortcutKac<T extends SearchItem>(
  items: readonly T[],
  name: string,
  kac: string,
): T[] {
  const key = compactName(name);
  return items.map((i) =>
    i.matchedPerson?.role === 'author' && compactName(i.matchedPerson.name) === key
      ? { ...i, matchedPerson: { ...i.matchedPerson, kac } }
      : i,
  );
}

// ───────────────────────── 화면 열기 ─────────────────────────

export type AuthorRef = { kac: string; name: string | null } | { kac: null; name: string };

/** 라우트 /author/[id] — id 가 전거번호면 전거, 아니면 이름. name 파라미터는 표시·카카오 보강용 한글 이름 */
export function parseAuthorRoute(id: string | undefined, name?: string | null): AuthorRef | null {
  const raw = (id ?? '').trim();
  if (isKacId(raw)) return { kac: raw, name: name?.trim() || null };
  return raw ? { kac: null, name: raw } : null;
}

// ───────────────────────── 저서 목록 ─────────────────────────

/** LOD 저서 한 줄 (KMO… 국내 단행본) */
export type LodBook = {
  title: string;
  /** "9788936473235 (1)" · "9791141601591 (세트)" · ISBN10 그대로 오기도 함 */
  isbn: string;
  year: string | null;
  publisher: string | null;
  /** 이 책의 지은이·옮긴이 수 — 선집을 거르는 데 씀 */
  creatorCount: number;
};

/** 공유 캐시(authors.books)에 저장하는 모양 — 같은 책의 판본은 하나로 묶은 뒤 대표 판본 */
export type AuthorBook = {
  title: string;
  isbn13: string;
  year: number | null;
  publisher: string | null;
  /** 묶인 판본 수 */
  editions: number;
};

/** 이 수보다 지은이·옮긴이가 많으면 선집·작품집으로 보고 저서에서 뺌 */
export const MAX_BOOK_CREATORS = 3;
export const MAX_AUTHOR_BOOKS = 60;

/** LOD ISBN 칸 → ISBN13. 세트 ISBN 은 낱권이 아니라 뺌 */
export function lodIsbn13(raw: string): string | null {
  if (/세트|set/i.test(raw)) return null;
  const first = raw.trim().split(/[\s(]/)[0];
  return toIsbn13(first);
}

/**
 * 저서 정리 — 선집 제외, 세트 ISBN 제외, 같은 제목(판본 표시·부제 무시)은 하나로 묶고
 * 대표는 가장 최근 판본. 최신순(연도 모르는 것은 뒤), 같은 해는 제목순.
 */
export function pickAuthorBooks(rows: readonly LodBook[], max = MAX_AUTHOR_BOOKS): AuthorBook[] {
  const groups = new Map<string, { best: AuthorBook; isbns: Set<string> }>();
  for (const r of rows) {
    if (r.creatorCount > MAX_BOOK_CREATORS) continue;
    const isbn13 = lodIsbn13(r.isbn);
    const title = r.title.trim();
    const key = normalizeTitle(title);
    if (!isbn13 || !key) continue;
    const year = Number(/^\d{4}/.exec(r.year ?? '')?.[0]) || null;
    const book: AuthorBook = {
      title,
      isbn13,
      year,
      publisher: r.publisher?.trim() || null,
      editions: 1,
    };
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { best: book, isbns: new Set([isbn13]) });
      continue;
    }
    g.isbns.add(isbn13);
    if ((book.year ?? 0) > (g.best.year ?? 0)) g.best = book;
  }
  return [...groups.values()]
    .map((g) => ({ ...g.best, editions: g.isbns.size }))
    .sort(
      (a, b) =>
        (b.year ?? -Infinity) - (a.year ?? -Infinity) || a.title.localeCompare(b.title, 'ko'),
    )
    .slice(0, max);
}

/** 이름 기반 — 카카오 저자 중 이름이 정확히 같은 사람이 있는 책만 ("한강" ≠ "한강희") */
export function isExactAuthor(authors: readonly string[], name: string): boolean {
  const key = normalizeAuthor(name);
  return !!key && authors.some((a) => normalizeAuthor(a) === key);
}

// ───────────────────────── 머리 ─────────────────────────

/** 앞에 둘 직업 — 저자 페이지라 글 쓰는 일을 먼저 */
const WRITER_JOBS = ['소설가', '시인', '작가', '수필가', '번역가', '평론가', '저술가'];

/** "소설가[小說家]" · "교수(대학)[敎授]" → "소설가" · "교수". 글 쓰는 일 먼저, 최대 3개 */
export function jobLabels(jobs: readonly string[], max = 3): string[] {
  const clean = [
    ...new Set(
      jobs
        .map((j) =>
          j
            .replace(/\[[^\]]*\]/g, '')
            .replace(/\([^)]*\)/g, '')
            .trim(),
        )
        .filter(Boolean),
    ),
  ];
  const rank = (j: string) => {
    const i = WRITER_JOBS.indexOf(j);
    return i < 0 ? WRITER_JOBS.length : i;
  };
  return clean.sort((a, b) => rank(a) - rank(b)).slice(0, max);
}

// ───────────────────────── author 함수 응답 ─────────────────────────

export type AuthorProfile = {
  /** 전거번호 — 이름 기반이면 null */
  kac: string | null;
  /** 표시 이름 (화면이 넘긴 한글 이름, 없으면 전거 이름) */
  name: string;
  /** 전거 이름이 표시 이름과 다를 때 ("Harari, Yuval Noah") */
  originalName: string | null;
  birthYear: number | null;
  jobs: string[];
  photoUrl: string | null;
  /** 약력 — 전거의 위키데이터(owl:sameAs)로 찾은 한국어 위키백과 요약. 없으면 null */
  biography: string | null;
  /** 실제로 쓴 정보 출처 — "정보 제공 · 국립중앙도서관 · 카카오 · 위키백과" (person infoSources) */
  sources: InfoSource[];
};

export type AuthorResponse = {
  author: AuthorProfile;
  /** 저서 — 검색 결과 모양(바로 기록 · 상세 열기 재사용). 같은 책 판본은 groupKey 로 묶임 */
  books: PersonWork[];
  /** 이름으로 찾은 결과 — 동명이인 안내 */
  byName: boolean;
};

// ───────────────────────── MY ─────────────────────────

/**
 * 내 책 중 이 저자 책 — 저자 항목의 전거번호가 같거나(전거 페이지),
 * 전거가 없는 항목은 이름이 같으면(KAC 미부여·조회 전 책). 이름 페이지는 이름만 봄.
 * 저서 목록에 있는 ISBN 의 작품도 포함.
 */
export function isAuthorWork(
  work: Pick<MineWork, 'creators' | 'sourceId'>,
  ref: AuthorRef,
  bookIsbns: ReadonlySet<string> = new Set(),
): boolean {
  if (work.sourceId && bookIsbns.has(work.sourceId)) return true;
  const name = ref.name ? normalizeAuthor(ref.name) : '';
  return work.creators.some((c) => {
    if (c.role !== 'author') return false;
    if (ref.kac && isKacId(c.kac)) return c.kac === ref.kac;
    return !!name && normalizeAuthor(c.name) === name;
  });
}

export function authorMine(
  works: readonly MineWork[],
  ref: AuthorRef,
  bookIsbns: ReadonlySet<string> = new Set(),
): PersonMine {
  return summarizeMine(works.filter((w) => isAuthorWork(w, ref, bookIsbns)));
}
