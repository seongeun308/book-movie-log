// 03 검색 — 카카오 책 + TMDB(+KOBIS 보완) 검색 결과를 한 모양(SearchItem)으로 정리하고,
// 제목뿐 아니라 인물(감독·출연·저자) 이름으로 찾은 결과도 합쳐서,
// 호출한 사용자의 기존 기록("이미 기록됨" / "다른 판본 기록 있음")을 붙여 돌려줌.
import { TtlCache } from '../_shared/cache.ts';
import { userClient } from '../_shared/clients.ts';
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
  type RecordedInfo,
  type SearchItem,
  type SearchResponse,
  type SearchScope,
  type SearchSource,
} from '../_shared/domain/search.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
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

    const cacheKey = `${scope}|${query.toLowerCase()}`;
    let external = cache.get(cacheKey);
    if (!external) {
      external = await searchExternal(query, scope);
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
    tmdbItem(p.movie, { role: p.role, name: p.person, originalName: p.personOriginal }),
  );
  const personBooks = kakaoItems(kakaoPeople, query);

  // 제목 일치 → 인물 이름 일치 → 나머지 제목 결과(영화 → 책) → 이름 일부만 맞는 인물 (mergeSearchResults)
  // 인물 결과는 이름난 영화인이면 영화 먼저, 아니면 책 먼저 (동명이인 저자 대비)
  const items = mergeSearchResults(
    query,
    [...movies, ...books],
    [...personMovies, ...personBooks],
    normalizeTitle,
    personTypeFirst(tmdbPeople[0]?.topPopularity ?? null),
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

type SummaryRow = {
  work_id: string;
  status: RecordedInfo['status'];
  latest_round: number;
  edition_id: string | null;
};

/** 사용자 권한(RLS)으로 우리 DB 를 먼저 조회해 기존 기록을 붙임 */
async function attachRecords(req: Request, items: SearchItem[]): Promise<SearchItem[]> {
  if (!items.length) return items;
  const db = userClient(req);
  const isbns = items.flatMap((i) => (i.isbn13 ? [i.isbn13] : []));
  const groupKeys = [...new Set(items.flatMap((i) => (i.groupKey ? [i.groupKey] : [])))];
  const movieIds = (source: SearchSource) =>
    items.filter((i) => i.type === 'movie' && i.source === source).map((i) => i.sourceId);

  const [editions, grouped, tmdbWorks, kobisWorks] = await Promise.all([
    isbns.length
      ? db.from('editions').select('id, work_id, isbn13').in('isbn13', isbns)
      : Promise.resolve({ data: [] }),
    groupKeys.length
      ? db
          .from('works')
          .select('id, normalized_key')
          .eq('type', 'book')
          .is('created_by', null) // 직접 등록 작품에는 판본을 붙일 수 없음 (canAttachEdition)
          .in('normalized_key', groupKeys)
      : Promise.resolve({ data: [] }),
    movieIds('tmdb').length
      ? db
          .from('works')
          .select('id, source_id')
          .eq('source', 'tmdb')
          .in('source_id', movieIds('tmdb'))
      : Promise.resolve({ data: [] }),
    movieIds('kobis').length
      ? db
          .from('works')
          .select('id, source_id')
          .eq('source', 'kobis')
          .in('source_id', movieIds('kobis'))
      : Promise.resolve({ data: [] }),
  ]);

  const editionWork = new Map(
    (editions.data ?? []).map((e) => [e.isbn13 as string, e.work_id as string]),
  );
  const groupWorks = new Map<string, string[]>();
  for (const w of grouped.data ?? []) {
    const list = groupWorks.get(w.normalized_key as string) ?? [];
    list.push(w.id as string);
    groupWorks.set(w.normalized_key as string, list);
  }
  const movieWork = new Map<string, string>();
  for (const w of tmdbWorks.data ?? []) movieWork.set(`tmdb:${w.source_id}`, w.id as string);
  for (const w of kobisWorks.data ?? []) movieWork.set(`kobis:${w.source_id}`, w.id as string);

  const workIds = [
    ...new Set([
      ...editionWork.values(),
      ...[...groupWorks.values()].flat(),
      ...movieWork.values(),
    ]),
  ];
  if (!workIds.length) return items;

  const { data: summaries } = await db
    .from('v_work_summary')
    .select('work_id, status, latest_round, edition_id')
    .in('work_id', workIds);
  const byWork = new Map(
    ((summaries ?? []) as SummaryRow[]).map((s) => [
      s.work_id,
      { workId: s.work_id, status: s.status, round: s.latest_round, editionId: s.edition_id },
    ]),
  );

  return items.map((item) => {
    if (item.type === 'movie') {
      const workId = movieWork.get(`${item.source}:${item.sourceId}`);
      return { ...item, recorded: (workId && byWork.get(workId)) || null };
    }
    const workId = item.isbn13 ? editionWork.get(item.isbn13) : undefined;
    const recorded = (workId && byWork.get(workId)) || null;
    if (recorded) return { ...item, recorded };
    const sibling = (item.groupKey ? groupWorks.get(item.groupKey) : undefined)
      ?.map((id) => byWork.get(id))
      .find(Boolean);
    return { ...item, otherEdition: sibling ?? null };
  });
}
