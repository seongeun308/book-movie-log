import { isTmdbPosterPath, type CoverOverride, type CoverTarget } from '@/domain/cover';
import { normalizeSpineColor } from '@/domain/shelf';
import { readFileBytes } from '@/lib/fileBytes';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError, toApiError } from './errors';
import { LOCAL_DB_ENABLED, readRows } from './local/db';
import { requestSync } from './local/sync';

export const COVER_BUCKET = 'covers';
/** 서명 URL 유효 시간 — 상세를 다시 받으면 새로 발급 */
export const SIGNED_URL_SECONDS = 60 * 60 * 24;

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
    spinePhotoPath: r.spine_image_path ?? null,
    spinePhotoUrl: null,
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
    .select('id, work_id, edition_id, cover_image_path, tmdb_poster_path, spine_image_path')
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

/** 사진 표지 · 책등 사진에 서명 URL 을 채움 (한 번에 여러 개) */
export async function signCoverPhotos(overrides: CoverOverride[]): Promise<CoverOverride[]> {
  const paths = overrides
    .flatMap((o) => [o.photoPath, o.spinePhotoPath])
    .filter((p): p is string => !!p);
  if (paths.length) {
    const signed = await getSupabase()
      .storage.from(COVER_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS);
    // 서명에 실패해도 화면은 보여 줌 — 원래 표지 · 책등 색으로 대체 (resolveCover · toShelfBook)
    const byPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
    for (const o of overrides) {
      if (o.photoPath) o.photoUrl = byPath.get(o.photoPath) ?? null;
      if (o.spinePhotoPath) o.spinePhotoUrl = byPath.get(o.spinePhotoPath) ?? null;
    }
  }
  return overrides;
}

async function findExisting(target: CoverTarget) {
  const supabase = getSupabase();
  const query = supabase
    .from('user_cover_overrides')
    .select('id, cover_image_path, tmdb_poster_path, spine_color, spine_image_path')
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
  spine_image_path: string | null;
};

type OverrideFields = Partial<
  Pick<
    ExistingOverride,
    'cover_image_path' | 'tmdb_poster_path' | 'spine_color' | 'spine_image_path'
  >
>;

/** 표지 · 책등 칸 중 하나라도 남아 있는지 — 다 비면 행을 소프트 삭제 */
const keepsAny = (o: ExistingOverride, clearing: (keyof OverrideFields)[]) =>
  (['cover_image_path', 'tmdb_poster_path', 'spine_color', 'spine_image_path'] as const).some(
    (k) => !clearing.includes(k) && !!o[k],
  );

/**
 * 오버라이드 한 행을 대상당 하나로 유지 (부분 유니크 인덱스라 upsert 대신 찾아서 갱신).
 * 바꾸기 전 행을 돌려줌 — 바뀐 사진 파일을 지우는 데 씀.
 */
async function saveOverride(
  target: CoverTarget,
  fields: OverrideFields,
  message = '표지를 바꾸지 못했어요.',
): Promise<ExistingOverride | null> {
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
  return existing;
}

export async function removePhoto(path: string | null) {
  if (!path) return;
  // 지우지 못해도 표지는 이미 바뀜 — 남은 파일은 용량만 차지
  await getSupabase().storage.from(COVER_BUCKET).remove([path]);
}

/** 로컬 JPEG 를 covers/{user_id}/{id}.jpg 로 올리고 경로를 돌려줌 */
export async function uploadPhoto(jpegUri: string): Promise<string> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new ApiError('internal', '로그인이 필요해요.');

  const path = `${userId}/${newId()}.jpg`;
  const bytes = await readFileBytes(jpegUri);
  const upload = await supabase.storage
    .from(COVER_BUCKET)
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (upload.error) {
    throw new ApiError('internal', '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return path;
}

/** 책: 압축한 사진(로컬 JPEG)을 올리고 표지로 지정 */
export async function setPhotoCover(target: CoverTarget, jpegUri: string): Promise<void> {
  const path = await uploadPhoto(jpegUri);
  try {
    const previous = await saveOverride(target, { cover_image_path: path, tmdb_poster_path: null });
    await removePhoto(previous?.cover_image_path ?? null);
    afterCoverChange();
  } catch (e) {
    await removePhoto(path);
    throw e;
  }
}

/**
 * 11 책장 — 책등 사진(잘라 압축한 로컬 JPEG)을 올리고 책등으로 지정. 표지 사진과 같은 버킷 · 권한.
 * 사진과 고른 색은 둘 중 하나라 고른 색은 비움 (domain/spinePhoto). 온라인 전용(표지 사진과 같음).
 */
export async function setSpinePhoto(target: CoverTarget, jpegUri: string): Promise<void> {
  const path = await uploadPhoto(jpegUri);
  try {
    const previous = await saveOverride(
      target,
      { spine_image_path: path, spine_color: null },
      '책등 사진을 저장하지 못했어요.',
    );
    await removePhoto(previous?.spine_image_path ?? null);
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
  await removePhoto(previous?.cover_image_path ?? null);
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
      keepsAny(existing, ['cover_image_path', 'tmdb_poster_path'])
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
 * 책등 사진이 있으면 함께 지움(사진과 고른 색은 둘 중 하나 — "색으로 돌아가기").
 * 표지 사진·포스터와 같은 행이라, 지울 때 표지 칸이 남아 있으면 책등 칸만 비움.
 */
export async function setSpineColor(target: CoverTarget, color: string | null): Promise<void> {
  const message = '책등 색을 바꾸지 못했어요.';
  if (color === null) {
    const existing = await findExisting(target);
    if (!existing?.spine_color && !existing?.spine_image_path) return;
    const { error } = await getSupabase()
      .from('user_cover_overrides')
      .update(
        keepsAny(existing, ['spine_color', 'spine_image_path'])
          ? { spine_color: null, spine_image_path: null }
          : { deleted_at: new Date().toISOString() },
      )
      .eq('id', existing.id);
    if (error) throw new ApiError('internal', message);
    await removePhoto(existing.spine_image_path);
    afterCoverChange();
    return;
  }
  const hex = normalizeSpineColor(color);
  if (!hex) throw new ApiError('bad_request', '색이 올바르지 않아요.');
  const previous = await saveOverride(
    target,
    { spine_color: hex, spine_image_path: null },
    message,
  );
  await removePhoto(previous?.spine_image_path ?? null);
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
