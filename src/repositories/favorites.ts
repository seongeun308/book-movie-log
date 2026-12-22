import { resolveCover, type CoverOverride } from '@/domain/cover';
import { pickFavoriteEdition, type Favorite } from '@/domain/favorite';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { localCoverOverrides } from './covers';
import { ApiError, isNetworkError, offlineOnlyError } from './errors';
import { LOCAL_DB_ENABLED, readRow, readRows } from './local/db';
import { cacheWork, ensureLocalReady } from './local/sync';
import { localInsert, localUpdate, nowIso } from './local/write';
import { fetchAllPages, fetchMyCoverOverrides } from './workList';

type FavoriteRow = {
  id: string;
  work_id: string;
  edition_id: string | null;
  favorited_at: string;
  deleted_at: string | null;
};

const LOAD_FAIL = '찜한 작품을 불러오지 못했어요.';

/** 내가 찜한 작품 전부 (푼 것 제외) — 검색 · 상세의 하트와 "찜한 작품" 목록이 같이 씀 */
export async function fetchFavorites(): Promise<Favorite[]> {
  if (LOCAL_DB_ENABLED) return fetchFavoritesLocal();
  const supabase = getSupabase();
  const [rows, overrides] = await Promise.all([
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('favorites')
          .select(
            `work_id, edition_id, favorited_at,
             works!favorites_work_id_fkey(type, title, creators, cover_url, source, source_id,
               normalized_key, created_by,
               editions!editions_work_id_fkey(id, isbn13, cover_url, published_date))`,
          )
          .is('deleted_at', null)
          .order('id')
          .range(a, b),
      LOAD_FAIL,
    ),
    // 바꿔 둔 표지를 못 받아도 목록은 보여 줌 (원래 표지)
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  return rows.map((r) => toFavorite(r, r.works, r.works?.editions ?? [], overrides));
}

async function fetchFavoritesLocal(): Promise<Favorite[]> {
  await ensureLocalReady();
  const favorites = (await readRows<FavoriteRow>('favorites')).filter((f) => !f.deleted_at);
  if (!favorites.length) return [];
  const [works, editions, overrides] = await Promise.all([
    readRows<any>('works'),
    readRows<any>('editions'),
    localCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  const workById = new Map(works.map((w) => [w.id as string, w]));
  const editionsByWork = new Map<string, any[]>();
  for (const e of editions) {
    const list = editionsByWork.get(e.work_id);
    if (list) list.push(e);
    else editionsByWork.set(e.work_id, [e]);
  }
  return favorites.map((f) =>
    toFavorite(f, workById.get(f.work_id), editionsByWork.get(f.work_id) ?? [], overrides),
  );
}

// DB 행 → 도메인 타입 변환 지점
function toFavorite(
  row: Pick<FavoriteRow, 'work_id' | 'edition_id' | 'favorited_at'>,
  work: any,
  editionRows: any[],
  overrides: readonly CoverOverride[],
): Favorite {
  const editions = [...editionRows]
    .sort((a, b) => (a.published_date ?? '\uffff').localeCompare(b.published_date ?? '\uffff'))
    .map((e) => ({ id: e.id as string, coverUrl: e.cover_url as string | null }));
  const edition = pickFavoriteEdition(row.edition_id, editions);
  const isBook = work?.type === 'book';
  // 책은 판본에, 영화는 작품에 건 표지 (domain/cover coverTarget)
  const override = overrides.find((o) =>
    isBook && edition ? o.editionId === edition.id : o.workId === row.work_id,
  );
  const cover = resolveCover(override, edition?.coverUrl, work?.cover_url);
  return {
    workId: row.work_id,
    editionId: row.edition_id,
    favoritedAt: row.favorited_at,
    type: work?.type ?? 'movie',
    title: work?.title ?? '',
    creators: (Array.isArray(work?.creators) ? work.creators : [])
      .filter((c: any) => c?.role !== 'translator' && typeof c?.name === 'string')
      .map((c: any) => c.name),
    coverUrl: cover.uri,
    coverCacheKey: cover.cacheKey,
    source: work?.source ?? '',
    sourceId: work?.source_id ?? null,
    groupKey: isBook && !work.created_by ? (work.normalized_key ?? null) : null,
    isbns: editionRows.map((e) => e.isbn13).filter((v): v is string => !!v),
  };
}

export type SetFavoriteInput = {
  workId: string;
  favorite: boolean;
  /** 책: 고른 판본 (찜할 때만) */
  editionId?: string | null;
};

/**
 * 찜하기 · 풀기 — 누른 결과(favorite)를 그대로 받으므로 두 번 불려도 같은 결과.
 * unique(user_id, work_id) 라 푼 행도 남아 있음 → 있으면 그 행을 되살리고, 없으면 새로 만듦.
 */
export async function setFavorite(input: SetFavoriteInput): Promise<void> {
  if (LOCAL_DB_ENABLED) return setFavoriteLocal(input);
  const { workId, favorite } = input;
  const supabase = getSupabase();
  if (!favorite) {
    const { error } = await supabase
      .from('favorites')
      .update({ deleted_at: new Date().toISOString() })
      .eq('work_id', workId)
      .is('deleted_at', null);
    if (error) throw saveError(error, '찜을 풀지 못했어요.');
    return;
  }
  // 되살릴 때 찜한 시각은 DB 트리거(set_favorited_at)가 새로 찍음
  const editionId = input.editionId ?? null;
  const revived = await supabase
    .from('favorites')
    .update({ deleted_at: null, edition_id: editionId })
    .eq('work_id', workId)
    .not('deleted_at', 'is', null)
    .select('id');
  if (revived.error) throw saveError(revived.error, '찜하지 못했어요.');
  if (revived.data.length) return;
  const { error } = await supabase
    .from('favorites')
    .insert({ id: newId(), work_id: workId, edition_id: editionId });
  // 유일 제약 — 다른 탭 · 기기에서 이미 찜한 작품이면 그대로 성공
  if (error && error.code !== '23505') throw saveError(error, '찜하지 못했어요.');
}

function saveError(error: { code?: string; message?: string }, message: string): ApiError {
  return isNetworkError(error) ? offlineOnlyError() : new ApiError('internal', message);
}

/** 기기 — 다른 기기와 겹치면 올릴 때 서버 행에 합침 (local/sync mergeFavorite) */
async function setFavoriteLocal({ workId, favorite, editionId }: SetFavoriteInput): Promise<void> {
  await ensureLocalReady();
  const existing = (await readRows<FavoriteRow>('favorites', workId))[0];
  if (!favorite) {
    if (existing && !existing.deleted_at) {
      await localUpdate('favorites', existing.id, { deleted_at: nowIso() });
    }
    return;
  }
  if (existing && !existing.deleted_at) return;
  // 기기에 작품이 없으면 목록이 비지 않게 받아 둠 (있으면 네트워크를 기다리지 않음 — 오프라인에서도 바로)
  if (!(await readRow('works', workId))) await cacheWork(workId).catch(() => undefined);
  const fields = { edition_id: editionId ?? null, favorited_at: nowIso() };
  if (existing) {
    await localUpdate('favorites', existing.id, { ...fields, deleted_at: null });
  } else {
    await localInsert('favorites', { id: newId(), work_id: workId, ...fields }, workId);
  }
}
