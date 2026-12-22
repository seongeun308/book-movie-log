import { getSupabase } from '@/lib/supabase';

import { COVER_BUCKET, removePhoto, SIGNED_URL_SECONDS, uploadPhoto } from './covers';

/**
 * 21 서재 꾸미기 — 내 사진 벽지. 표지 사진과 같은 비공개 버킷 · 본인 폴더(covers/{user_id}/…)라
 * 권한 규칙과 계정 삭제 때 정리(delete-account)를 그대로 씀. 경로는 settings.libraryDecor 에 저장.
 */
export const uploadWallPhoto = (jpegUri: string): Promise<string> => uploadPhoto(jpegUri);

/** 더는 쓰지 않는 사진 지우기 — 실패해도 벽지는 이미 바뀌었으니 조용히 넘어감 */
export async function removeWallPhotos(paths: readonly string[]): Promise<void> {
  await Promise.all(paths.map((p) => removePhoto(p).catch(() => undefined)));
}

export async function signWallPhoto(path: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .storage.from(COVER_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) throw error;
  return data?.signedUrl ?? null;
}
