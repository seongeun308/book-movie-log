// 03 검색 — 카카오 책 + TMDB(+KOBIS 보완) 검색 결과를 한 모양(SearchItem)으로 정리하고,
// 제목뿐 아니라 인물(감독·출연·저자) 이름으로 찾은 결과도 합쳐서,
// 호출한 사용자의 기존 기록("이미 기록됨" / "다른 판본 기록 있음")을 붙여 돌려줌.
import { TtlCache } from '../_shared/cache.ts';
import { adminClient } from '../_shared/clients.ts';
import {
  lodAuthorKac,
  resolveShortcutKac,
  shortcutAuthorIsbns,
  shortcutAuthorName,
  storedAuthorKac,
  withShortcutKac,
} from '../_shared/domain/author.ts';
import {
  isbnQuery,
  normalizeTitle,
  pickIsbn13,
  splitEditionLabel,
  workGroupKey,
} from '../_shared/domain/edition.ts';
import {
  bookPersonMatch,
  mergeSearchResults,
  personTypeFirst,
  wantsPersonSearch,
  type SearchItem,
  type SearchResponse,
  type SearchScope,
  type SearchSource,
} from '../_shared/domain/search.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { attachRecords } from '../_shared/records.ts';
import {
  hasKakaoKey,
  kakaoDate,
  searchKakaoBooks,
  type KakaoBook,
} from '../_shared/sources/kakao.ts';
import { hasKobisKey, kobisDate, searchKobisMovies } from '../_shared/sources/kobis.ts';
import {
  hasTmdbToken,
  searchTmdbMovies,
  tmdbPoster,
  type TmdbMovie,
} from '../_shared/sources/tmdb.ts';
import { lodCreatorsByIsbn } from '../_shared/sources/lod.ts';
import { searchTmdbPersonMovies } from '../_shared/sources/tmdbPeople.ts';

type Body = { query?: string; scope?: SearchScope };

// 외부 결과(사용자 기록 붙이기 전)만 캐시 — 10분
const cache = new TtlCache<{ items: SearchItem[]; failed: SearchSource[] }>(10 * 60_000);

Deno.serve(
  handle(async (req) => {
    const { query: raw, scope = 'all' } = await readBody<Body>(req);
    const query = (raw ?? '').trim().slice(0, 100);
    if (!query) return json({ items: [], failedSources: [] } satisfies SearchResponse);
    if (!['all', 'movie', 'book'].includes(scope))
      throw new HttpError(400, 'bad_request', '범위가 올바르지 않아요.');

    const cacheKey = `${scope}|${query.toLowerCase()}`;
    let external = cache.get(cacheKey);
    if (!external) {
      external = await searchExternal(query, scope);
      external = { ...external, items: await withAuthorAuthority(external.items, query) };
      // 전부 실패한 결과는 캐시하지 않음
      if (external.items.length || !external.failed.length) cache.set(cacheKey, external);
    }
    if (!external.items.length && external.failed.length) {
      throw new HttpError(502, 'source_failed', '작품 정보를 불러오지 못했어요.');
    }

    const items = await attachRecords(req, external.items);
    return json({ items, failedSources: external.failed } satisfies SearchResponse);
  }),
);

/** 외부 검색만 (사용자 기록 붙이기 전) — 내보내는 건 스크립트로 확인하기 위해서 */
export async function searchExternal(query: string, scope: SearchScope) {
  const failed: SearchSource[] = [];
  const guard = async <T>(source: SearchSource, enabled: boolean, run: () => Promise<T[]>) => {
    if (!enabled) return [] as T[];
    try {
      return await run();
    } catch (e) {
      console.warn(source, e);
      failed.push(source);
      return [] as T[];
    }
  };

  // ISBN(바코드 스캔 · 직접 입력)이면 책만, 카카오도 ISBN 으로 찾음 — 정확한 판본 하나
  const isbn = isbnQuery(query);
  const wantMovie = scope !== 'book' && !isbn;
  const wantBook = scope !== 'movie';
  // 인물 검색은 덧붙이는 결과 — 실패해도 출처 실패로 알리지 않고 조용히 뺌
  const wantPerson = !isbn && wantsPersonSearch(query);
  const extra = async <T>(enabled: boolean, run: () => Promise<T[]>) => {
    if (!enabled) return [] as T[];
    try {
      return await run();
    } catch (e) {
      console.warn('person search', e);
      return [] as T[];
    }
  };
  // 호출: TMDB 제목 · KOBIS 제목 · 카카오 제목 + TMDB 인물(1 + 인물마다 1, 최대 2명) · 카카오 저자 — 모두 병렬
  const [tmdb, kobis, kakao, tmdbPeople, kakaoPeople] = await Promise.all([
    guard('tmdb', wantMovie && hasTmdbToken(), () => searchTmdbMovies(query)),
    guard('kobis', wantMovie && hasKobisKey(), () => searchKobisMovies(query)),
    guard('kakao', wantBook && hasKakaoKey(), () =>
      isbn ? searchKakaoBooks(isbn, { target: 'isbn' }) : searchKakaoBooks(query),
    ),
    extra(wantPerson && wantMovie && hasTmdbToken(), async () => [
      await searchTmdbPersonMovies(query),
    ]),
    extra(wantPerson && wantBook && hasKakaoKey(), () =>
      searchKakaoBooks(query, { target: 'person', size: 20 }),
    ),
  ]);
  if (wantMovie && !hasTmdbToken() && !hasKobisKey()) failed.push('tmdb');
  if (wantBook && !hasKakaoKey()) failed.push('kakao');

  const movies: SearchItem[] = tmdb.map((m) => tmdbItem(m));

  // KOBIS 는 TMDB 에 없는 것만 — 제목이 같고 연도가 1년 이내(또는 한쪽 연도를 모름)면 같은 영화로 봄
  const tmdbByTitle = new Map<string, (number | null)[]>();
  for (const m of movies) {
    const k = normalizeTitle(m.title);
    tmdbByTitle.set(k, [...(tmdbByTitle.get(k) ?? []), m.date ? Number(m.date.slice(0, 4)) : null]);
  }
  for (const k of kobis) {
    const title = k.movieNm.trim();
    const date = kobisDate(k.openDt);
    const year = Number(date?.slice(0, 4) ?? k.prdtYear) || null;
    const years = tmdbByTitle.get(normalizeTitle(title));
    if (years?.some((y) => y === null || year === null || Math.abs(y - year) <= 1)) continue;
    movies.push({
      key: `movie:kobis:${k.movieCd}`,
      type: 'movie',
      source: 'kobis',
      sourceId: k.movieCd,
      title,
      editionLabel: null,
      originalTitle: k.movieNmEn.trim() || null,
      creators: k.directors.map((d) => d.peopleNm.trim()),
      translators: [],
      publisher: null,
      date: date ?? (year ? `${year}-01-01` : null),
      coverUrl: null,
      isbn13: null,
      groupKey: null,
      recorded: null,
      otherEdition: null,
      matchedPerson: null,
    });
  }

  const books = kakaoItems(kakao, query);
  const personMovies = (tmdbPeople[0]?.movies ?? []).map((p) =>
    tmdbItem(p.movie, {
      role: p.role,
      name: p.person,
      originalName: p.personOriginal,
      tmdbId: p.personId,
    }),
  );
  const personBooks = kakaoItems(kakaoPeople, query);

  // 제목 일치 → 인물 이름 일치 → 나머지 제목 결과(영화 → 책) → 이름 일부만 맞는 인물 (mergeSearchResults)
  // 인물 결과는 이름난 영화인이면 영화 먼저, 아니면 책 먼저 (동명이인 저자 대비).
  // 검색어가 이름난 인물 이름 그대로면 제목 일치 작품 사이로 그 인물의 대표작을 끌어올림 ("한강")
  const topPopularity = tmdbPeople[0]?.topPopularity ?? null;
  const items = mergeSearchResults(
    query,
    [...movies, ...books],
    [...personMovies, ...personBooks],
    normalizeTitle,
    personTypeFirst(topPopularity),
    topPopularity,
  );
  return { items, failed };
}

function tmdbItem(m: TmdbMovie, matchedPerson: SearchItem['matchedPerson'] = null): SearchItem {
  return {
    key: `movie:tmdb:${m.id}`,
    type: 'movie',
    source: 'tmdb',
    sourceId: String(m.id),
    title: m.title,
    editionLabel: null,
    originalTitle: m.original_title && m.original_title !== m.title ? m.original_title : null,
    // 감독은 상세에서만 옴 — 검색 결과에는 연도로 구분. 감독으로 찾았으면 그 사람은 알고 있음
    creators: matchedPerson?.role === 'director' ? [matchedPerson.name] : [],
    translators: [],
    publisher: null,
    date: m.release_date || null,
    coverUrl: tmdbPoster(m.poster_path, 'w185'),
    isbn13: null,
    groupKey: null,
    recorded: null,
    otherEdition: null,
    matchedPerson,
  };
}

/** 카카오 책 결과 → SearchItem. ISBN 없는 결과는 등록할 수 없어 뺌. 저자·역자가 검색어와 맞으면 표시 */
function kakaoItems(docs: KakaoBook[], query: string): SearchItem[] {
  const books: SearchItem[] = [];
  const isbnSeen = new Set<string>();
  for (const b of docs) {
    const isbn13 = pickIsbn13(b.isbn);
    if (!isbn13 || isbnSeen.has(isbn13)) continue;
    isbnSeen.add(isbn13);
    const { title, editionLabel } = splitEditionLabel(b.title);
    books.push({
      key: `book:${isbn13}`,
      type: 'book',
      source: 'kakao',
      sourceId: isbn13,
      title,
      editionLabel,
      originalTitle: null,
      creators: b.authors,
      translators: b.translators,
      publisher: b.publisher || null,
      date: kakaoDate(b.datetime),
      coverUrl: b.thumbnail || null,
      isbn13,
      groupKey: workGroupKey(b.title, b.authors),
      recorded: null,
      otherEdition: null,
      matchedPerson: bookPersonMatch(b.authors, b.translators, query),
    });
  }
  return books;
}

/** 저자 바로가기 전거 확인용 LOD 타임아웃 — 검색이 눈에 띄게 늦어지지 않게 짧게 (보통 0.1~0.5초) */
const LOD_TIMEOUT_MS = 1200;

/**
 * 검색 저자 바로가기를 전거 페이지로 (28 · W21 2차) — 이름이 검색어와 같은 저자의 책 앞 3권에서
 * 전거를 모아 하나로 모일 때만 붙임 (domain/author resolveShortcutKac). 저장된 작품(works.creators)을 먼저 보고,
 * 저장 안 된 책만 LOD 를 ISBN 으로 병렬 조회. 실패·시간 초과·불일치면 그대로(이름 기반).
 */
async function withAuthorAuthority(items: SearchItem[], query: string): Promise<SearchItem[]> {
  const name = shortcutAuthorName(items, query);
  if (!name) return items;
  const isbns = shortcutAuthorIsbns(items, name);
  try {
    const { data, error } = await adminClient()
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
        const item = items.find((i) => i.isbn13 === isbn);
        if (!item) return null;
        const lod = await lodCreatorsByIsbn(isbn, LOD_TIMEOUT_MS).catch(
          (e) => (console.warn('lod shortcut', e), null),
        );
        return lod ? lodAuthorKac(item.creators, item.translators, lod, name) : null;
      }),
    );
    const kac = resolveShortcutKac(found);
    return kac ? withShortcutKac(items, name, kac) : items;
  } catch (e) {
    console.warn('author shortcut', e);
    return items;
  }
}
