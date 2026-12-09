// 03 검색 — 카카오 책 + TMDB(+KOBIS 보완) 검색 결과를 한 모양(SearchItem)으로 정리하고,
// 제목뿐 아니라 인물(감독·출연·저자) 이름으로 찾은 결과도 합쳐서,
// 호출한 사용자의 기존 기록("이미 기록됨" / "다른 판본 기록 있음")을 붙여 돌려줌.
import { TtlCache } from '../_shared/cache.ts';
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
import { Timings } from '../_shared/timing.ts';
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

    const timings = new Timings();
    const cacheKey = `${scope}|${query.toLowerCase()}`;
    let external = cache.get(cacheKey);
    timings.note('cache', external ? 'hit' : 'miss');
    if (!external) {
      // 저자 바로가기는 이름 기반으로 바로 내보내고 전거(KAC) 확인은 저자 화면(author 함수)에서
      external = await searchExternal(query, scope, timings);
      // 전부 실패한 결과는 캐시하지 않음
      if (external.items.length || !external.failed.length) cache.set(cacheKey, external);
    }
    if (!external.items.length && external.failed.length) {
      timings.log('search');
      throw new HttpError(502, 'source_failed', '작품 정보를 불러오지 못했어요.');
    }

    const found = external.items;
    const items = await timings.time('attachRecords', () => attachRecords(req, found));
    timings.note('items', items.length);
    timings.log('search');
    return json({ items, failedSources: external.failed } satisfies SearchResponse, 200, {
      'Server-Timing': timings.header(),
    });
  }),
);

/** 외부 검색만 (사용자 기록 붙이기 전) — 내보내는 건 스크립트로 확인하기 위해서 */
export async function searchExternal(
  query: string,
  scope: SearchScope,
  timings: Timings = new Timings(),
) {
  const failed: SearchSource[] = [];
  const guard = async <T>(source: SearchSource, enabled: boolean, run: () => Promise<T[]>) => {
    if (!enabled) return [] as T[];
    try {
      return await timings.time(source, run);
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
  // 인물 검색은 덧붙이는 결과 — 실패해도 출처 실패로 알리지 않고 조용히 뺌.
  // TMDB 인물은 두 단계(인물 → 영화 목록)라 1.5초 안에 못 끝나면 인물 결과 없이 응답 (PERSON_SEARCH_TIMEOUT_MS)
  const wantPerson = !isbn && wantsPersonSearch(query);
  const extra = async <T>(name: string, enabled: boolean, run: () => Promise<T[]>) => {
    if (!enabled) return [] as T[];
    try {
      return await timings.time(name, run);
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
    extra('tmdbPerson', wantPerson && wantMovie && hasTmdbToken(), async () => [
      await searchTmdbPersonMovies(query),
    ]),
    extra('kakaoPerson', wantPerson && wantBook && hasKakaoKey(), () =>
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
