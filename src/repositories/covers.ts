import { isTmdbPosterPath, type CoverOverride, type CoverTarget } from '@/domain/cover';
import { normalizeSpineColor } from '@/domain/shelf';
import { readFileBytes } from '@/lib/fileBytes';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';
import { LOCAL_DB_ENABLED, readRows } from './local/db';
import { requestSync } from './local/sync';

const BUCKET = 'covers';
/** 서명 URL 유효 시간 — 상세를 다시 받으면 새로 발급 */
const SIGNED_URL_SECONDS = 60 * 60 * 24;

// DB 행 → 도메인 타입 (photoUrl 은 서명 후 채움)
export function toOverride(r: any): CoverOverride {
  return {
    id: r.id,
    workId: r.work_id,
    editionId: r.edition_id,
    photoPath: r.cover_image_path,
    photoUrl: null,
    tmdbPosterPath: r.tmdb_poster_path,
    spineColor: r.spine_color ?? null,
  };
}

/** 이 작품(또는 그 판본)에 내가 바꿔 둔 표지 — 사진은 서명 URL 까지 */
export async function fetchCoverOverrides(
  workId: string,
  editionIds: string[],
): Promise<CoverOverride[]> {
  const supabase = getSupabase();
  const targets = [`work_id.eq.${workId}`];
  if (editionIds.length) targets.push(`edition_id.in.(${editionIds.join(',')})`);
  const { data, error } = await supabase
    .from('user_cover_overrides')
    .select('id, work_id, edition_id, cover_image_path, tmdb_poster_path')
    .or(targets.join(','))
    .is('deleted_at', null);
  if (error) throw new ApiError('internal', '표지 정보를 불러오지 못했어요.');
  return signCoverPhotos((data ?? []).map(toOverride));
}

/**
 * 기기 로컬 DB 의 표지 오버라이드 (오프라인에서도 포스터 · 책등 색 유지).
 * 사진은 서명 URL 이 필요해 연결되어 있을 때만 — 실패하면 원래 표지로 대체 (resolveCover)
 */
export async function localCoverOverrides(
  workId?: string,
  editionIds: string[] = [],
): Promise<CoverOverride[]> {
  const rows = await readRows<any>('user_cover_overrides');
  const editions = new Set(editionIds);
  const mine = rows.filter(
    (r) =>
      !r.deleted_at &&
      (workId === undefined ||
        r.work_id === workId ||
        (r.edition_id && editions.has(r.edition_id))),
  );
  return signCoverPhotos(mine.map(toOverride)).catch(() => mine.map(toOverride));
}

/** 표지를 바꾼 뒤(온라인 전용) 로컬 DB 도 맞춤 */
function afterCoverChange() {
  if (LOCAL_DB_ENABLED) requestSync(0);
}

/** 사진 표지에 서명 URL 을 채움 (한 번에 여러 개) */
export async function signCoverPhotos(overrides: CoverOverride[]): Promise<CoverOverride[]> {
  const paths = overrides.map((o) => o.photoPath).filter((p): p is string => !!p);
  if (paths.length) {
    const signed = await getSupabase()
      .storage.from(BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS);
    // 서명에 실패해도 화면은 보여 줌 — 원래 표지로 대체 (resolveCover)
    const byPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
    for (const o of overrides) if (o.photoPath) o.photoUrl = byPath.get(o.photoPath) ?? null;
  }
  return overrides;
}

async function findExisting(target: CoverTarget) {
  const supabase = getSupabase();
  const query = supabase
    .from('user_cover_overrides')
    .select('id, cover_image_path, tmdb_poster_path, spine_color')
    .is('deleted_at', null);
  const { data, error } = await (
    'editionId' in target
      ? query.eq('edition_id', target.editionId)
      : query.eq('work_id', target.workId)
  ).maybeSingle();
  if (error) throw new ApiError('internal', '표지를 바꾸지 못했어요.');
  return data as ExistingOverride | null;
}

type ExistingOverride = {
  id: string;
  cover_image_path: string | null;
  tmdb_poster_path: string | null;
  spine_color: string | null;
};

type OverrideFields = Partial<
  Pick<ExistingOverride, 'cover_image_path' | 'tmdb_poster_path' | 'spine_color'>
>;

/** 오버라이드 한 행을 대상당 하나로 유지 (부분 유니크 인덱스라 upsert 대신 찾아서 갱신) */
async function saveOverride(
  target: CoverTarget,
  fields: OverrideFields,
  message = '표지를 바꾸지 못했어요.',
): Promise<string | null> {
  const supabase = getSupabase();
  const existing = await findExisting(target);
  const { error } = existing
    ? await supabase.from('user_cover_overrides').update(fields).eq('id', existing.id)
    : await supabase.from('user_cover_overrides').insert({
        id: newId(),
        work_id: 'workId' in target ? target.workId : null,
        edition_id: 'editionId' in target ? target.editionId : null,
        ...fields,
      });
  if (error) throw new ApiError('internal', message);
  return existing?.cover_image_path ?? null;
}

async function removePhoto(path: string | null) {
  if (!path) return;
  // 지우지 못해도 표지는 이미 바뀜 — 남은 파일은 용량만 차지
  await getSupabase().storage.from(BUCKET).remove([path]);
}

/** 책: 압축한 사진(로컬 JPEG)을 올리고 표지로 지정 */
export async function setPhotoCover(target: CoverTarget, jpegUri: string): Promise<void> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new ApiError('internal', '로그인이 필요해요.');

  const path = `${userId}/${newId()}.jpg`;
  const bytes = await readFileBytes(jpegUri);
  const upload = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) {
    throw new ApiError('internal', '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  try {
    const previous = await saveOverride(target, { cover_image_path: path, tmdb_poster_path: null });
    await removePhoto(previous);
    afterCoverChange();
  } catch (e) {
    await removePhoto(path);
    throw e;
  }
}

/** 영화: 고른 TMDB 포스터 */
export async function setTmdbPoster(workId: string, posterPath: string): Promise<void> {
  if (!isTmdbPosterPath(posterPath)) throw new ApiError('bad_request', '포스터가 올바르지 않아요.');
  const previous = await saveOverride(
    { workId },
    { cover_image_path: null, tmdb_poster_path: posterPath },
  );
  await removePhoto(previous);
  afterCoverChange();
}

/**
 * 원래 표지로 되돌리기 — 사진 파일 삭제. 같은 행에 책등 색이 남아 있으면 표지 칸만 비우고,
 * 아무것도 남지 않으면 오버라이드 소프트 삭제
 */
export async function resetCover(target: CoverTarget): Promise<void> {
  const existing = await findExisting(target);
  if (!existing) return;
  const { error } = await getSupabase()
    .from('user_cover_overrides')
    .update(
      existing.spine_color
        ? { cover_image_path: null, tmdb_poster_path: null }
        : { deleted_at: new Date().toISOString() },
    )
    .eq('id', existing.id);
  if (error) throw new ApiError('internal', '표지를 되돌리지 못했어요.');
  await removePhoto(existing.cover_image_path);
  afterCoverChange();
}

/**
 * 11 책장 길게 누르기 — 책등 색 바꾸기. null 이면 원래 색(판본·표지·장르)으로.
 * 표지 사진·포스터와 같은 행이라, 지울 때 표지 칸이 남아 있으면 그 칸만 비움.
 */
export async function setSpineColor(target: CoverTarget, color: string | null): Promise<void> {
  const message = '책등 색을 바꾸지 못했어요.';
  if (color === null) {
    const existing = await findExisting(target);
    if (!existing?.spine_color) return;
    const keep = existing.cover_image_path || existing.tmdb_poster_path;
    const { error } = await getSupabase()
      .from('user_cover_overrides')
      .update(keep ? { spine_color: null } : { deleted_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) throw new ApiError('internal', message);
    afterCoverChange();
    return;
  }
  const hex = normalizeSpineColor(color);
  if (!hex) throw new ApiError('bad_request', '색이 올바르지 않아요.');
  await saveOverride(target, { spine_color: hex }, message);
  afterCoverChange();
}

export type TmdbPoster = {
  path: string;
  language: 'ko' | 'en' | null;
  width: number;
  height: number;
};

/** 영화 포스터 목록 — tmdb-posters Edge Function */
export async function fetchTmdbPosters(workId: string): Promise<TmdbPoster[]> {
  const { data, error } = await getSupabase().functions.invoke<{ posters: TmdbPoster[] }>(
    'tmdb-posters',
    { body: { workId } },
  );
  if (error) throw await toApiError(error);
  return (data?.posters ?? []).filter((p) => isTmdbPosterPath(p.path));
}
