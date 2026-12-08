// 04 · W3 작품 상세 덧붙임 정보 — 책 목차(국립중앙도서관 seoji) · 영화 원작 책(TMDB 원작자 + 카카오).
// 상세를 열 때 works.extras_fetched_at 이 비었거나 30일이 지났으면(domain/workExtras needsExtras) 한 번 불러 공유 캐시에 저장.
// "이 저자의 다른 책"은 여기서 하지 않음 — 앱이 author 함수(저자 상세)를 그대로 부름.
// 호출: 책 — seoji 최대 3번(작품 판본 ISBN 차례로, 목차가 나오면 멈춤) /
//       영화 — TMDB 상세 1번(+원작자 다른 이름 최대 2번, 제목·저자가 맞는 책이 이름만으로 안 나올 때) + 카카오 제목 검색 1번.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { adminClient } from '../_shared/clients.ts';
import { pickIsbn13 } from '../_shared/domain/edition.ts';
import {
  type BasedOnBook,
  isSameTitle,
  needsExtras,
  pickSourceBooks,
  sourceAuthors,
} from '../_shared/domain/workExtras.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { hasKakaoKey, kakaoDate, searchKakaoBooks } from '../_shared/sources/kakao.ts';
import { hasNlKey } from '../_shared/sources/nl.ts';
import { findNlToc } from '../_shared/sources/nlToc.ts';
import { hasTmdbToken } from '../_shared/sources/tmdb.ts';
import { getTmdbPersonNames, getTmdbSourceInfo } from '../_shared/sources/tmdbSource.ts';

type Body = { workId?: unknown };
export type ExtrasResult = { workId: string; updated: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 목차를 찾아볼 판본 수 */
const MAX_TOC_ISBNS = 3;
/** 이름으로 짝이 안 지을 때 다른 이름을 받아 볼 원작자 수 */
const MAX_ALIAS_LOOKUPS = 2;

Deno.serve(
  handle(async (req) => {
    const { workId } = await readBody<Body>(req);
    if (typeof workId !== 'string' || !UUID.test(workId))
      throw new HttpError(400, 'bad_request', '작품이 올바르지 않아요.');
    return json(await refreshExtras(adminClient(), workId));
  }),
);

type Patch = { toc?: string | null; based_on?: BasedOnBook[]; extras_fetched_at: string };

async function refreshExtras(db: SupabaseClient, workId: string): Promise<ExtrasResult> {
  const { data: work } = await db
    .from('works')
    .select('id, type, source, source_id, extras_fetched_at')
    .eq('id', workId)
    .maybeSingle();
  if (!work) throw new HttpError(404, 'not_found', '작품을 찾을 수 없어요.');
  const target = {
    type: work.type,
    source: work.source,
    sourceId: work.source_id,
    extrasFetchedAt: work.extras_fetched_at,
  };
  if (!needsExtras(target)) return { workId, updated: false };

  let patch: Patch | null = null;
  if (work.type === 'book' && hasNlKey()) {
    const toc = await bookToc(db, workId, work.source_id);
    if (toc !== undefined) patch = { toc, extras_fetched_at: new Date().toISOString() };
  } else if (work.type === 'movie' && hasTmdbToken() && hasKakaoKey()) {
    const basedOn = await movieSourceBooks(work.source_id);
    if (basedOn) patch = { based_on: basedOn, extras_fetched_at: new Date().toISOString() };
  }
  if (!patch) return { workId, updated: false };

  // 동시에 두 번 열려도 한 번만 — 읽었을 때와 같은 extras_fetched_at 일 때만 고침
  const update = db.from('works').update(patch).eq('id', workId);
  const { error } = await (work.extras_fetched_at
    ? update.eq('extras_fetched_at', work.extras_fetched_at)
    : update.is('extras_fetched_at', null));
  if (error) throw error;
  return { workId, updated: true };
}

/**
 * 작품을 처음 만든 판본 → 나머지 판본 순으로 목차를 찾음. 없으면 null,
 * 한 번도 제대로 묻지 못했으면(모두 실패) undefined — 저장하지 않고 다음에 다시
 */
async function bookToc(
  db: SupabaseClient,
  workId: string,
  sourceIsbn: string,
): Promise<string | null | undefined> {
  const { data: editions } = await db
    .from('editions')
    .select('isbn13')
    .eq('work_id', workId)
    .order('published_date', { ascending: false });
  const isbns = [
    ...new Set([sourceIsbn, ...(editions ?? []).map((e) => e.isbn13 as string | null)]),
  ]
    .filter((i): i is string => !!i && /^\d{13}$/.test(i))
    .slice(0, MAX_TOC_ISBNS);
  let asked = false;
  for (const isbn of isbns) {
    try {
      const toc = await findNlToc(isbn);
      asked = true;
      if (toc) return toc;
    } catch (e) {
      console.warn('nl toc', e);
    }
  }
  return asked ? null : undefined;
}

/**
 * 원작 책 — TMDB 원작자가 있을 때만 카카오에서 영화 제목(한국어)으로 찾아 제목·저자가 맞는 책.
 * 원작자 이름(TMDB 표시 이름)으로 짝이 안 지으면 원작자의 다른 이름(한국어 표기)까지.
 * 원작이 없으면 [], 외부 호출 실패면 null (저장하지 않고 다음에 다시)
 */
async function movieSourceBooks(tmdbId: string): Promise<BasedOnBook[] | null> {
  try {
    const info = await getTmdbSourceInfo(tmdbId);
    const keywords = (info.keywords?.keywords ?? []).map((k) => k.name);
    const authors = sourceAuthors(keywords, info.credits?.crew ?? []);
    if (!authors.length) return [];

    const titles = [info.title, info.original_title !== info.title ? info.original_title : null];
    const docs = await searchKakaoBooks(info.title, { target: 'title', size: 30 });
    const candidates = docs.flatMap((d) => {
      const isbn13 = pickIsbn13(d.isbn);
      return isbn13 && isSameTitle(d.title, titles)
        ? [
            {
              isbn13,
              title: d.title,
              authors: d.authors,
              translators: d.translators,
              publisher: d.publisher || null,
              date: kakaoDate(d.datetime),
              coverUrl: d.thumbnail || null,
            },
          ]
        : [];
    });
    if (!candidates.length) return [];

    let names = authors.map((a) => a.name);
    let picked = pickSourceBooks(candidates, titles, names);
    if (!picked.length) {
      const aliases = await Promise.all(
        authors.slice(0, MAX_ALIAS_LOOKUPS).map((a) => getTmdbPersonNames(a.id)),
      );
      names = [...names, ...aliases.flat()];
      picked = pickSourceBooks(candidates, titles, names);
    }
    return picked;
  } catch (e) {
    console.warn('source books', e);
    return null;
  }
}
