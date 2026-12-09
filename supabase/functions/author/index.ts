// 28 · W21 2차 책 저자 상세 — 전거(KAC…)가 있으면 국립중앙도서관 LOD 저자 정보 · 저서(공유 캐시 authors, 7일),
// 없으면 이름으로 카카오 저자 검색(이름이 정확히 같은 책만, 동명이인 안내) — 단 그 책 앞 3권의 전거가 하나로
// 모이면 전거로 (검색 저자 바로가기는 이름 기반이라). 표지·ISBN 은 카카오로 보강(저장하지 않음).
// 저서에는 호출한 사용자의 기록(상태 배지 · 다른 판본 기록)을 붙임.
// 약력: 전거의 위키데이터(owl:sameAs)가 있으면 한국어 위키백과 요약(CC BY-SA — 출처 링크). 실패하면 약력 없이.
// 호출: 전거 — 캐시가 오래됐거나 예전 버전일 때만 LOD 2번(저자 · 저서, 병렬) + 위키 최대 2번
//       + 카카오 저자 검색 최대 2쪽 / 이름 — 카카오 최대 2쪽 + 전거 확인(카카오 정확도순 1쪽 + 저장 안 된 책만
//       LOD ISBN 최대 3번, 병렬). 전거가 모이면 전거 경로를 이어서.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { TtlCache } from '../_shared/cache.ts';
import { adminClient } from '../_shared/clients.ts';
import {
  type AuthorBook,
  type AuthorProfile,
  type AuthorResponse,
  authorKacIsbns,
  isExactAuthor,
  jobLabels,
  lodAuthorKac,
  MAX_BOOK_CREATORS,
  pickAuthorBooks,
  resolveShortcutKac,
  storedAuthorKac,
} from '../_shared/domain/author.ts';
import {
  normalizeTitle,
  pickIsbn13,
  splitEditionLabel,
  workGroupKey,
} from '../_shared/domain/edition.ts';
import {
  infoSources,
  isPersonStale,
  PERSON_CACHE_VERSION,
  type PersonWork,
} from '../_shared/domain/person.ts';
import { isKacId } from '../_shared/domain/workInfo.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { attachRecords } from '../_shared/records.ts';
import {
  hasKakaoKey,
  kakaoDate,
  type KakaoBook,
  searchKakaoBooks,
} from '../_shared/sources/kakao.ts';
import { lodAuthor, lodAuthorBooks, lodCreatorsByIsbn } from '../_shared/sources/lod.ts';
import { wikiPersonInfo } from '../_shared/sources/wiki.ts';

type Body = { kac?: unknown; name?: unknown };

type AuthorRow = {
  kac: string;
  label: string;
  birth_year: number | null;
  jobs: string[] | null;
  photo_url: string | null;
  biography: string | null;
  biography_source: string | null;
  wiki_url: string | null;
  wikidata_id: string | null;
  books: unknown;
  fetched_at: string;
  cache_version: number;
};

const COLUMNS =
  'kac, label, birth_year, jobs, photo_url, biography, biography_source, wiki_url, wikidata_id, books, fetched_at, cache_version';
/** 카카오 저자 검색 — 한 쪽 50권, 최대 2쪽 */
const KAKAO_PAGES = 2;

// 카카오 결과는 영구 저장 금지 — 메모리에만 10분
const kakaoCache = new TtlCache<KakaoBook[]>(10 * 60_000);

Deno.serve(
  handle(async (req) => {
    const body = await readBody<Body>(req);
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 50) : '';
    let result: { author: AuthorProfile; books: PersonWork[]; byName: boolean };
    if (body.kac !== undefined && body.kac !== null) {
      if (!isKacId(body.kac))
        throw new HttpError(400, 'bad_request', '저자 정보가 올바르지 않아요.');
      result = await byAuthority(adminClient(), body.kac, name || null);
    } else {
      if (!name) throw new HttpError(400, 'bad_request', '저자 이름이 없어요.');
      // 검색 저자 바로가기 · 전거 없는 저자 링크 — 이 이름의 책 앞 3권 전거가 하나로 모이면 전거 페이지 내용으로.
      // (검색 응답을 늦추지 않으려고 검색 함수에서 여기로 옮김.) 확인 실패·불일치면 이름 기반 그대로
      const [named, kac] = await Promise.all([byName(name), nameAuthority(adminClient(), name)]);
      result = named;
      if (kac) {
        result = await byAuthority(adminClient(), kac, name).catch(
          (e) => (console.warn('author by resolved kac', e), result),
        );
      }
    }
    const books = await attachRecords(req, result.books);
    return json({ ...result, books } satisfies AuthorResponse);
  }),
);

// ───────────────────────── 전거 ─────────────────────────

async function byAuthority(db: SupabaseClient, kac: string, name: string | null) {
  const row = await loadAuthor(db, kac);
  const display = name || row.label;
  const author: AuthorProfile = {
    kac,
    name: display,
    originalName: row.label !== display ? row.label : null,
    birthYear: row.birth_year,
    jobs: jobLabels(row.jobs ?? []),
    photoUrl: row.photo_url,
    biography: row.biography,
    sources: infoSources(['국립중앙도서관', '카카오'], {
      biographySource: row.biography_source,
      wikiUrl: row.wiki_url,
    }),
  };
  const books = Array.isArray(row.books) ? (row.books as AuthorBook[]) : [];
  const kakao = await kakaoByPerson(display).catch((e) => (console.warn('kakao', e), []));
  return { author, books: enrich(books, display, kakao), byName: false };
}

/** 캐시가 있고 7일이 안 지났으면 그대로, 아니면 LOD 에서 받아 저장. 받기 실패면 오래된 캐시라도 씀 */
async function loadAuthor(db: SupabaseClient, kac: string): Promise<AuthorRow> {
  const { data: cached } = await db.from('authors').select(COLUMNS).eq('kac', kac).maybeSingle();
  if (cached && !isPersonStale(cached.fetched_at, new Date(), cached.cache_version))
    return cached as AuthorRow;

  const [profile, rows] = await Promise.all([
    lodAuthor(kac).catch((e) => (console.warn('lod author', e), undefined)),
    lodAuthorBooks(kac).catch((e) => (console.warn('lod books', e), undefined)),
  ]);
  if (profile === undefined || rows === undefined) {
    if (cached) return cached as AuthorRow;
    throw new HttpError(502, 'source_failed', '저자 정보를 불러오지 못했어요.');
  }
  if (!profile?.label) throw new HttpError(404, 'not_found', '저자를 찾을 수 없어요.');
  const wiki = profile.wikidataId
    ? await wikiPersonInfo(profile.wikidataId, { needBio: true, needBirthplace: false })
    : null;
  const bio = wiki?.extract && wiki.wikiUrl ? wiki.extract : null;

  const row = {
    kac,
    label: profile.label,
    birth_year: profile.birthYear,
    jobs: profile.jobs,
    photo_url: profile.photoUrl,
    isni: profile.isni,
    biography: bio,
    biography_source: bio ? 'wikipedia' : null,
    wiki_url: bio ? wiki?.wikiUrl ?? null : null,
    wikidata_id: profile.wikidataId,
    books: pickAuthorBooks(rows),
    fetched_at: new Date().toISOString(),
    cache_version: PERSON_CACHE_VERSION,
  };
  const { data, error } = await db.from('authors').upsert(row).select(COLUMNS).single();
  if (error) console.warn('authors upsert', error);
  return (data as AuthorRow | null) ?? row;
}

/**
 * LOD 저서 → 검색 결과 모양. 카카오에 같은 ISBN 이 있으면 표지를, 없고 같은 제목이 있으면
 * 그 판본(카카오가 아는 ISBN — 바로 기록·상세 열기가 카카오 ISBN 조회라)으로 바꿈.
 */
function enrich(books: AuthorBook[], name: string, kakao: KakaoBook[]): PersonWork[] {
  const byIsbn = new Map<string, KakaoBook>();
  const byTitle = new Map<string, KakaoBook>();
  for (const k of kakao) {
    const isbn = pickIsbn13(k.isbn);
    if (isbn && !byIsbn.has(isbn)) byIsbn.set(isbn, k);
    const t = normalizeTitle(k.title);
    if (t && !byTitle.has(t)) byTitle.set(t, k);
  }
  return books.map((b) => {
    const exact = byIsbn.get(b.isbn13);
    const k = exact ?? byTitle.get(normalizeTitle(b.title));
    const isbn13 = (k && pickIsbn13(k.isbn)) || b.isbn13;
    return bookItem({
      isbn13,
      title: b.title,
      editionLabel: null,
      authors: k?.authors.length ? k.authors : [name],
      translators: k?.translators ?? [],
      publisher: k?.publisher || b.publisher,
      // 제목으로만 맞춘 판본이면 날짜는 LOD 연도 — 목록 순서(LOD 연도순)와 어긋나지 않게
      date: exact
        ? kakaoDate(exact.datetime)
        : b.year
          ? `${b.year}-01-01`
          : k
            ? kakaoDate(k.datetime)
            : null,
      coverUrl: k?.thumbnail || null,
    });
  });
}

// ───────────────────────── 이름 → 전거 ─────────────────────────

/** 이름 → 전거 확인용 LOD 타임아웃 — 저자 화면이 눈에 띄게 늦어지지 않게 짧게 (보통 0.1~0.5초) */
const LOD_TIMEOUT_MS = 1200;

/**
 * 이름으로 들어온 저자의 전거 (28 · W21 2차) — 카카오 저자 검색 정확도순(검색 화면과 같은 순서)에서 이 이름이 저자인
 * 책 앞 3권의 전거를 모아 하나로 모일 때만 (domain/author resolveShortcutKac). 최신순(저서 목록)은 갓 나온 판본 ·
 * 동명이인 책이 앞에 와서 LOD 에 없거나 갈리기 쉬움. 저장된 작품(works.creators)을 먼저 보고, 저장 안 된 책만
 * LOD 를 ISBN 으로 병렬 조회. 실패·시간 초과·불일치면 null(이름 기반).
 */
async function nameAuthority(db: SupabaseClient, name: string): Promise<string | null> {
  try {
    const docs = await kakaoRelevant(name);
    const books = docs.flatMap((d) => {
      const isbn13 = pickIsbn13(d.isbn);
      return isbn13 ? [{ isbn13, creators: d.authors, translators: d.translators }] : [];
    });
    const isbns = authorKacIsbns(books, name);
    if (!isbns.length) return null;
    const { data, error } = await db
      .from('works')
      .select('source_id, creators')
      .eq('source', 'kakao')
      .in('source_id', isbns);
    if (error) console.warn('works kac', error);
    const stored = new Map<string, string | null | undefined>(
      (data ?? []).map((w) => [
        w.source_id as string,
        storedAuthorKac(Array.isArray(w.creators) ? w.creators : [], name),
      ]),
    );
    const found = await Promise.all(
      isbns.map(async (isbn) => {
        const known = stored.get(isbn);
        if (known !== undefined) return known;
        const book = books.find((b) => b.isbn13 === isbn);
        if (!book) return null;
        const lod = await lodCreatorsByIsbn(isbn, LOD_TIMEOUT_MS).catch(
          (e) => (console.warn('lod name authority', e), null),
        );
        return lod ? lodAuthorKac(book.creators, book.translators, lod, name) : null;
      }),
    );
    return resolveShortcutKac(found);
  } catch (e) {
    console.warn('name authority', e);
    return null;
  }
}

/** 카카오 저자 검색 정확도순 한 쪽 (검색 화면의 저자 검색과 같은 요청) — 메모리에만 10분 */
async function kakaoRelevant(name: string): Promise<KakaoBook[]> {
  if (!hasKakaoKey()) return [];
  const key = `relevant|${name}`;
  const cached = kakaoCache.get(key);
  if (cached) return cached;
  const docs = await searchKakaoBooks(name, { target: 'person', size: 20 });
  kakaoCache.set(key, docs);
  return docs;
}

// ───────────────────────── 이름 ─────────────────────────

/** 전거가 없는 저자 — 카카오 저자 검색 중 이름이 정확히 같은 책만. 판본은 groupKey 로 화면이 묶음 */
async function byName(name: string) {
  if (!hasKakaoKey()) throw new HttpError(503, 'source_unavailable', '책 정보를 불러올 수 없어요.');
  const docs = await kakaoByPerson(name).catch(() => {
    throw new HttpError(502, 'source_failed', '책 정보를 불러오지 못했어요.');
  });
  const seen = new Set<string>();
  const books: PersonWork[] = [];
  for (const d of docs) {
    const isbn13 = pickIsbn13(d.isbn);
    if (!isbn13 || seen.has(isbn13) || !isExactAuthor(d.authors, name)) continue;
    if (d.authors.length > MAX_BOOK_CREATORS) continue; // 선집·작품집
    seen.add(isbn13);
    const { title, editionLabel } = splitEditionLabel(d.title);
    books.push(
      bookItem({
        isbn13,
        title,
        editionLabel,
        authors: d.authors,
        translators: d.translators,
        publisher: d.publisher || null,
        date: kakaoDate(d.datetime),
        coverUrl: d.thumbnail || null,
        rawTitle: d.title,
      }),
    );
  }
  books.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const author: AuthorProfile = {
    kac: null,
    name,
    originalName: null,
    birthYear: null,
    jobs: [],
    photoUrl: null,
    biography: null,
    sources: infoSources(['카카오'], {}),
  };
  return { author, books, byName: true };
}

async function kakaoByPerson(name: string): Promise<KakaoBook[]> {
  if (!hasKakaoKey() || !name) return [];
  const cached = kakaoCache.get(name);
  if (cached) return cached;
  const pages = await Promise.all(
    Array.from({ length: KAKAO_PAGES }, (_, i) =>
      searchKakaoBooks(name, { target: 'person', size: 50, page: i + 1, sort: 'latest' }).catch(
        (e) => {
          if (i === 0) throw e;
          console.warn('kakao page', e);
          return [] as KakaoBook[];
        },
      ),
    ),
  );
  const docs = pages.flat();
  kakaoCache.set(name, docs);
  return docs;
}

function bookItem(b: {
  isbn13: string;
  title: string;
  editionLabel: string | null;
  authors: string[];
  translators: string[];
  publisher: string | null;
  date: string | null;
  coverUrl: string | null;
  rawTitle?: string;
}): PersonWork {
  return {
    key: `book:${b.isbn13}`,
    type: 'book',
    source: 'kakao',
    sourceId: b.isbn13,
    title: b.title,
    editionLabel: b.editionLabel,
    originalTitle: null,
    creators: b.authors,
    translators: b.translators,
    publisher: b.publisher,
    date: b.date,
    coverUrl: b.coverUrl,
    isbn13: b.isbn13,
    // 같은 책의 다른 판본 기록("다른 판본 기록 있음")과 화면의 판본 묶기에 씀
    groupKey: workGroupKey(b.rawTitle ?? b.title, b.authors),
    recorded: null,
    otherEdition: null,
    matchedPerson: null,
    character: null,
  };
}
