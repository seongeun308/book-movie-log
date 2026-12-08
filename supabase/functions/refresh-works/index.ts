// 외부 API 공유 캐시 주기 갱신 — pg_cron 이 하루 1번(03:30 KST) 부름 (마이그레이션 20261220000000_cache_refresh).
// 약관 준수: TMDB 6개월 캐시 제한 · 카카오 결과 영구 저장 금지. 무엇을 · 언제 · 몇 개는 domain/cacheRefresh.
//   tmdb_work      TMDB 영화 작품 → 상세를 다시 받아 덮어씀 (_shared/movieInfo tmdbWorkFields — import-work 와 같은 값)
//   tmdb_person    TMDB 인물 → 다시 받아 덮어씀 (_shared/people fetchPersonRow — person 함수와 같은 값)
//   kakao_edition  카카오 값뿐인 판본 → 국립중앙도서관 서지로 다시 채워 보고(찾으면 source 'nl'), 없으면 카카오로 다시
//   kakao_book     카카오 책 작품 → 작품 소개(카카오 contents)를 카카오로 다시, 카카오에 없으면 소개를 지움
//   + 영화 원작 책(works.based_on, 카카오 결과)이 30일 넘었으면 비움 → 상세를 열 때 work-extras 가 다시 받음
// 고르기는 DB 함수 cache_refresh_due (오래된 순 · 실패 뒤 기다리는 중인 것 제외).
// 실패하면 cache_refresh 에 실패 횟수 · 마지막 시도 시각 · 다음 시도 시각을 남겨 다음 실행에서 다시.
// 원본에서 사라진 것(TMDB 404 · 카카오 검색 없음)은 기록이 남아 있으니 지우지 않고 표시만 (90일 뒤 다시 확인).
// 사라진 TMDB 영화는 6개월 기한이 지나면 포스터 · 소개 · 출연진 등 TMDB 값만 비우고, 사라진 인물은 행을 지움.
// 인증: 사용자 JWT 가 아니라 CRON_SECRET (x-cron-secret 헤더, 상수 시간 비교). 배포는 --no-verify-jwt.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { adminClient } from '../_shared/clients.ts';
import { isCronRequest } from '../_shared/cron.ts';
import { extentBackfill, parseBookSize } from '../_shared/domain/bookSize.ts';
import {
  basedOnClearBefore,
  emptySummary,
  isPastTmdbLimit,
  nextRefreshState,
  REFRESH_BUDGET_MS,
  REFRESH_CONCURRENCY,
  REFRESH_KINDS,
  REFRESH_LIMITS,
  type RefreshKind,
  type RefreshOutcome,
  type RefreshSummary,
  staleBefore,
  TMDB_WORK_PURGE,
  tmdbLimitBefore,
} from '../_shared/domain/cacheRefresh.ts';
import { splitEditionLabel } from '../_shared/domain/edition.ts';
import { pickOverview } from '../_shared/domain/workInfo.ts';
import { isNotFoundError } from '../_shared/http.ts';
import { tmdbWorkFields } from '../_shared/movieInfo.ts';
import { paletteFromUrl } from '../_shared/palette.ts';
import { fetchPersonRow } from '../_shared/people.ts';
import { findKakaoBookByIsbn, hasKakaoKey, kakaoDate } from '../_shared/sources/kakao.ts';
import { findNlBook, hasNlKey, nlDate, nlPageCount } from '../_shared/sources/nl.ts';
import { getTmdbMovie, hasTmdbToken, tmdbPoster } from '../_shared/sources/tmdb.ts';

type Body = { kinds?: unknown; limit?: unknown };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ code: 'method' }, { status: 405 });
  if (!(await isCronRequest(req))) return Response.json({ code: 'unauthorized' }, { status: 401 });
  // 손으로 부를 때(점검) 종류 · 개수를 줄일 수 있음. 상한은 domain 값을 넘지 않음
  const body = (await req.json().catch(() => ({}))) as Body;
  const kinds = Array.isArray(body.kinds)
    ? REFRESH_KINDS.filter((k) => (body.kinds as unknown[]).includes(k))
    : [...REFRESH_KINDS];
  const limit =
    typeof body.limit === 'number' && Number.isInteger(body.limit) && body.limit > 0
      ? body.limit
      : null;
  try {
    const summary = await run(adminClient(), kinds, limit);
    console.log('refresh-works', JSON.stringify(summary));
    return Response.json(summary);
  } catch (e) {
    console.error(e);
    return Response.json({ code: 'internal' }, { status: 500 });
  }
});

const hasSource: Record<RefreshKind, () => boolean> = {
  tmdb_work: hasTmdbToken,
  tmdb_person: hasTmdbToken,
  // 국중도 키만 있어도 판본은 다시 채워 볼 수 있음
  kakao_edition: () => hasKakaoKey() || hasNlKey(),
  kakao_book: hasKakaoKey,
};

const refreshers: Record<RefreshKind, (db: SupabaseClient, key: string) => Promise<RefreshOutcome>> =
  {
    tmdb_work: refreshTmdbWork,
    tmdb_person: refreshTmdbPerson,
    kakao_edition: refreshKakaoEdition,
    kakao_book: refreshKakaoBook,
  };

type Due = { key: string; fetched_at: string | null; failures: number };

async function run(
  db: SupabaseClient,
  kinds: RefreshKind[],
  limitOverride: number | null,
): Promise<RefreshSummary> {
  const started = Date.now();
  const now = new Date();
  const summary = emptySummary();
  summary.basedOnCleared = await clearBasedOn(db, now);

  for (const kind of kinds) {
    if (!hasSource[kind]()) {
      summary.skipped.push(kind);
      continue;
    }
    const { data, error } = await db.rpc('cache_refresh_due', {
      p_kind: kind,
      p_stale_before: staleBefore(kind, now).toISOString(),
      p_now: now.toISOString(),
      p_limit: Math.min(limitOverride ?? REFRESH_LIMITS[kind], REFRESH_LIMITS[kind]),
    });
    if (error) throw error;
    const due = (data ?? []) as Due[];
    const stat = summary[kind];
    stat.picked = due.length;

    let next = 0;
    const worker = async () => {
      while (next < due.length) {
        if (Date.now() - started > REFRESH_BUDGET_MS) {
          summary.stoppedEarly = true;
          return;
        }
        const item = due[next++];
        const outcome = await refreshers[kind](db, item.key).catch((e) => {
          console.warn(kind, item.key, e);
          return 'failed' as const;
        });
        stat[outcome]++;
        // 사라진 것은 아래 purgeMissingTmdb 가 비우므로 실패만 셈
        if (outcome === 'failed' && kind.startsWith('tmdb') && isPastTmdbLimit(item.fetched_at, now))
          stat.pastLimit++;
        await saveState(db, kind, item, outcome, now);
      }
    };
    await Promise.all(Array.from({ length: REFRESH_CONCURRENCY }, worker));
    if (summary.stoppedEarly) break;
  }
  // 외부 호출 없음 — 시간 예산을 넘겨도 함
  await purgeMissingTmdb(db, now, summary);
  return summary;
}

/**
 * TMDB 에서 사라진 영화 · 인물 중 약관 기한(6개월)이 지난 것의 TMDB 값을 비움 (domain shouldPurgeMissing).
 * 영화: TMDB_WORK_PURGE 만 비우고 제목 등 서지 사실은 남김 / 인물: 행을 지움 (근거는 domain 주석).
 * 영화는 purged_at 을 남겨 매일 다시 고치지 않음(고칠 때마다 updated_at 이 바뀌어 앱이 다시 받음).
 */
async function purgeMissingTmdb(db: SupabaseClient, now: Date, summary: RefreshSummary) {
  const { data, error } = await db
    .from('cache_refresh')
    .select('kind, key, source_missing, purged_at')
    .in('kind', ['tmdb_work', 'tmdb_person'])
    .eq('source_missing', true)
    .is('purged_at', null)
    .limit(500);
  if (error) throw error;
  const cutoff = tmdbLimitBefore(now).toISOString();
  for (const r of data ?? []) {
    const kind = r.kind as 'tmdb_work' | 'tmdb_person';
    // 기한은 DB 의 fetched_at 으로 거름 (shouldPurgeMissing 과 같은 조건 — 받은 시각이 없으면 비우지 않음)
    const purged =
      kind === 'tmdb_work'
        ? await db
            .from('works')
            .update(TMDB_WORK_PURGE)
            .eq('id', r.key)
            .lt('fetched_at', cutoff)
            .select('id')
        : await db.from('people').delete().eq('tmdb_id', Number(r.key)).lt('fetched_at', cutoff).select('tmdb_id');
    if (purged.error) {
      console.warn('purge', kind, r.key, purged.error);
      continue;
    }
    if (!purged.data?.length) continue;
    summary[kind].purged++;
    const mark =
      kind === 'tmdb_work'
        ? await db
            .from('cache_refresh')
            .update({ purged_at: now.toISOString() })
            .eq('kind', kind)
            .eq('key', r.key)
        : // 인물은 행이 없어졌으니 기록도 지움
          await db.from('cache_refresh').delete().eq('kind', kind).eq('key', r.key);
    if (mark.error) console.warn('purge mark', kind, r.key, mark.error);
  }
}

/** 성공이면 기록을 지우고, 실패 · 사라짐이면 횟수 · 시각을 남김 (domain nextRefreshState) */
async function saveState(
  db: SupabaseClient,
  kind: RefreshKind,
  item: Due,
  outcome: RefreshOutcome,
  now: Date,
) {
  const state = nextRefreshState(outcome, item.failures, now);
  const { error } = state
    ? await db.from('cache_refresh').upsert({
        kind,
        key: item.key,
        attempted_at: now.toISOString(),
        failures: state.failures,
        next_attempt_at: state.nextAttemptAt,
        source_missing: state.sourceMissing,
      })
    : await db.from('cache_refresh').delete().eq('kind', kind).eq('key', item.key);
  if (error) console.warn('cache_refresh', kind, item.key, error);
}

/** 영화 원작 책(카카오 결과)이 30일 넘었으면 비움 — 외부 호출 없음 */
async function clearBasedOn(db: SupabaseClient, now: Date): Promise<number> {
  const { data, error } = await db
    .from('works')
    .update({ based_on: [], extras_fetched_at: null })
    .eq('type', 'movie')
    .lt('extras_fetched_at', basedOnClearBefore(now).toISOString())
    .neq('based_on', '[]')
    .select('id');
  if (error) throw error;
  return data?.length ?? 0;
}

/**
 * 읽었을 때와 같은 fetched_at 일 때만 고침 — 그사이 상세에서 새로 받았으면 그쪽을 남김.
 * 고친 행이 없어도(다른 쪽이 먼저 고침) 갱신된 것으로 봄
 */
async function updateIfUnchanged(
  db: SupabaseClient,
  table: 'works' | 'editions',
  id: string,
  fetchedAt: string | null,
  patch: Record<string, unknown>,
) {
  const q = db.from(table).update(patch).eq('id', id);
  const { error } = await (fetchedAt ? q.eq('fetched_at', fetchedAt) : q.is('fetched_at', null));
  if (error) throw error;
}

const nowIso = () => new Date().toISOString();

async function refreshTmdbWork(db: SupabaseClient, id: string): Promise<RefreshOutcome> {
  const { data: w, error } = await db
    .from('works')
    .select('id, source_id, cover_url, palette, fetched_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!w) return 'updated'; // 그사이 지워짐 — 할 일 없음
  let d;
  try {
    d = await getTmdbMovie(w.source_id);
  } catch (e) {
    if (isNotFoundError(e)) return 'missing';
    throw e;
  }
  const fields = await tmdbWorkFields(d);
  // 포스터가 바뀌었거나 대표색이 없을 때만 다시 뽑음
  const palette =
    fields.cover_url === w.cover_url && w.palette
      ? {}
      : { palette: await paletteFromUrl(tmdbPoster(d.poster_path, 'w185')) };
  await updateIfUnchanged(db, 'works', id, w.fetched_at, { ...fields, ...palette });
  return 'updated';
}

async function refreshTmdbPerson(db: SupabaseClient, key: string): Promise<RefreshOutcome> {
  const row = await fetchPersonRow(Number(key));
  if (row === 'not_found') return 'missing';
  if (!row) return 'failed';
  const { error } = await db.from('people').update(row).eq('tmdb_id', row.tmdb_id);
  if (error) throw error;
  return 'updated';
}

/**
 * 카카오 값뿐인 판본 — 국립중앙도서관 서지(영구 저장 가능)가 생겼으면 그 값으로 채우고 출처를 'nl' 로
 * (import-work 가 처음 가져올 때와 같은 기준). 없으면 카카오로 다시 받아 덮어씀.
 */
async function refreshKakaoEdition(db: SupabaseClient, id: string): Promise<RefreshOutcome> {
  const { data: e, error } = await db
    .from('editions')
    .select(
      'id, isbn13, publisher, published_date, cover_url, palette, page_count, height_mm, width_mm, thickness_mm, fetched_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!e?.isbn13) return 'updated';
  const isbn13: string = e.isbn13;

  // undefined = 국중도 조회 실패(카카오로라도 갱신하고 다음 주기에 다시), null = 서지 없음
  const nl = hasNlKey()
    ? await findNlBook(isbn13).catch((err) => (console.warn('nl', err), undefined))
    : null;
  if (nl) {
    const coverUrl = nl.TITLE_URL || e.cover_url;
    const palette = await coverPalette(e, coverUrl);
    await updateIfUnchanged(db, 'editions', id, e.fetched_at, {
      source: 'nl',
      ...extentBackfill(e, { pageCount: nlPageCount(nl.PAGE), ...parseBookSize(nl.BOOK_SIZE) }),
      // 비어 있던 서지만 국중도 값으로 (있는 값은 그대로 — import-work 와 같은 우선순위)
      ...(!e.publisher && nl.PUBLISHER ? { publisher: nl.PUBLISHER } : {}),
      ...(!e.published_date && nlDate(nl.PUBLISH_PREDATE)
        ? { published_date: nlDate(nl.PUBLISH_PREDATE) }
        : {}),
      cover_url: coverUrl,
      ...palette,
      fetched_at: nowIso(),
    });
    return 'updated';
  }

  if (!hasKakaoKey()) return nl === undefined ? 'failed' : 'missing';
  const k = await findKakaoBookByIsbn(isbn13);
  if (!k) return 'missing';
  const coverUrl = k.thumbnail || e.cover_url;
  const palette = await coverPalette(e, coverUrl);
  await updateIfUnchanged(db, 'editions', id, e.fetched_at, {
    edition_label: splitEditionLabel(k.title).editionLabel,
    ...(k.publisher ? { publisher: k.publisher } : {}),
    ...(kakaoDate(k.datetime) ? { published_date: kakaoDate(k.datetime) } : {}),
    translator: k.translators.join(', ') || null,
    cover_url: coverUrl,
    ...palette,
    fetched_at: nowIso(),
  });
  return 'updated';
}

/** 표지가 바뀌었거나 대표색이 없으면 다시 뽑은 { palette, spine_color }, 아니면 {} */
async function coverPalette(
  e: { cover_url: string | null; palette: string[] | null },
  coverUrl: string | null,
) {
  if (coverUrl === e.cover_url && e.palette) return {};
  const palette = await paletteFromUrl(coverUrl);
  if (!palette && coverUrl === e.cover_url) return {};
  return { palette, spine_color: palette?.[0] ?? null };
}

/**
 * 카카오 책 작품 — 카카오에서 받은 작품 소개(contents)를 다시. 제목 · 저자는 판본 묶기 키(normalized_key) ·
 * 저자 전거(kac)가 걸려 있어 바꾸지 않음(서지 사실). 카카오에 더 이상 없으면 소개를 지우고 사라짐 표시.
 */
async function refreshKakaoBook(db: SupabaseClient, id: string): Promise<RefreshOutcome> {
  const { data: w, error } = await db
    .from('works')
    .select('id, source_id, overview, fetched_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!w) return 'updated';
  const k = await findKakaoBookByIsbn(w.source_id);
  if (!k) {
    if (w.overview !== null) {
      const { error: e2 } = await db.from('works').update({ overview: null }).eq('id', id);
      if (e2) throw e2;
    }
    return 'missing';
  }
  await updateIfUnchanged(db, 'works', id, w.fetched_at, {
    overview: pickOverview(k.contents),
    fetched_at: nowIso(),
  });
  return 'updated';
}
