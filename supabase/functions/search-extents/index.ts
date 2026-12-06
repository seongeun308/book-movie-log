// W10 검색 카드의 쪽수 · 러닝타임 — 검색 API(카카오·TMDB)에는 없어서 카드가 뜬 뒤 따로 받음.
// 이미 저장된 작품(works·editions)은 DB 에서, 나머지는 국립중앙도서관(ISBN) · TMDB 상세 · KOBIS 상세에서.
// 한 항목이 실패해도 그 값만 null — 카드 표시를 막지 않음.
import { TtlCache } from '../_shared/cache.ts';
import { userClient } from '../_shared/clients.ts';
import {
  MAX_EXTENT_ITEMS,
  type ExtentRequest,
  type SearchExtent,
} from '../_shared/domain/search.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { getKobisMovie, hasKobisKey } from '../_shared/sources/kobis.ts';
import { findNlBook, hasNlKey, nlPageCount } from '../_shared/sources/nl.ts';
import { getTmdbMovie, hasTmdbToken } from '../_shared/sources/tmdb.ts';

type Body = { items?: ExtentRequest[] };

// 쪽수·러닝타임은 잘 안 바뀜 — 하루 (값을 못 받은 것은 캐시하지 않음)
const cache = new TtlCache<SearchExtent>(24 * 60 * 60_000, 2000);
const CONCURRENCY = 5;
const EMPTY: SearchExtent = { pageCount: null, runtime: null };

Deno.serve(
  handle(async (req) => {
    const { items } = await readBody<Body>(req);
    if (!Array.isArray(items) || items.length > MAX_EXTENT_ITEMS || !items.every(isRequest)) {
      throw new HttpError(400, 'bad_request', '요청 형식이 올바르지 않아요.');
    }

    const extents: Record<string, SearchExtent> = {};
    const missing: ExtentRequest[] = [];
    for (const it of items) {
      const hit = cache.get(it.key);
      if (hit) extents[it.key] = hit;
      else missing.push(it);
    }

    // 1) 이미 저장된 작품 — 공유 캐시 테이블(로그인 사용자 읽기 가능)
    const fromDb = await lookupDb(req, missing);
    for (const [key, extent] of fromDb) {
      extents[key] = extent;
      cache.set(key, extent);
    }

    // 2) 나머지는 외부 상세 — 동시에 몇 개씩
    const rest = missing.filter((it) => !fromDb.has(it.key));
    await eachLimited(rest, CONCURRENCY, async (it) => {
      const extent = await lookupExternal(it);
      extents[it.key] = extent ?? EMPTY;
      if (extent) cache.set(it.key, extent);
    });

    return json({ extents });
  }),
);

function isRequest(x: unknown): x is ExtentRequest {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  if (typeof r.key !== 'string' || typeof r.sourceId !== 'string') return false;
  if (r.type === 'book') return r.source === 'kakao' && /^\d{13}$/.test(r.sourceId);
  if (r.type === 'movie') {
    if (r.source === 'tmdb') return /^\d+$/.test(r.sourceId);
    if (r.source === 'kobis') return /^[0-9A-Za-z]{1,20}$/.test(r.sourceId);
  }
  return false;
}

async function lookupDb(req: Request, items: ExtentRequest[]): Promise<Map<string, SearchExtent>> {
  const found = new Map<string, SearchExtent>();
  const db = userClient(req);
  const isbns = items.filter((i) => i.type === 'book').map((i) => i.sourceId);
  const movies = items.filter((i) => i.type === 'movie');

  if (isbns.length) {
    const { data, error } = await db
      .from('editions')
      .select('isbn13, page_count')
      .in('isbn13', isbns)
      .not('page_count', 'is', null);
    if (error) console.warn('editions', error);
    for (const row of data ?? []) {
      found.set(`book:${row.isbn13}`, { pageCount: row.page_count, runtime: null });
    }
  }
  for (const source of ['tmdb', 'kobis'] as const) {
    const ids = movies.filter((m) => m.source === source).map((m) => m.sourceId);
    if (!ids.length) continue;
    const { data, error } = await db
      .from('works')
      .select('source_id, runtime')
      .eq('type', 'movie')
      .eq('source', source)
      .in('source_id', ids)
      .not('runtime', 'is', null);
    if (error) console.warn('works', error);
    for (const row of data ?? []) {
      const item = movies.find((m) => m.source === source && m.sourceId === row.source_id);
      if (item) found.set(item.key, { pageCount: null, runtime: row.runtime });
    }
  }
  return found;
}

async function lookupExternal(it: ExtentRequest): Promise<SearchExtent | null> {
  try {
    if (it.type === 'book') {
      if (!hasNlKey()) return null;
      const pageCount = nlPageCount((await findNlBook(it.sourceId))?.PAGE);
      return pageCount ? { pageCount, runtime: null } : null;
    }
    if (it.source === 'tmdb') {
      if (!hasTmdbToken()) return null;
      const runtime = (await getTmdbMovie(it.sourceId)).runtime;
      return runtime && runtime > 0 ? { pageCount: null, runtime } : null;
    }
    if (!hasKobisKey()) return null;
    const runtime = Number((await getKobisMovie(it.sourceId))?.showTm);
    return runtime > 0 ? { pageCount: null, runtime } : null;
  } catch (e) {
    console.warn('extent', it.key, e);
    return null;
  }
}

async function eachLimited<T>(list: T[], limit: number, run: (x: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) await run(list[next++]);
  });
  await Promise.all(workers);
}
