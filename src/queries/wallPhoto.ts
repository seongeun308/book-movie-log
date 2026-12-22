import { useQuery } from '@tanstack/react-query';

import { compressWallPhoto } from '@/lib/image';
import { signWallPhoto, uploadWallPhoto } from '@/repositories/wallPhoto';

import { queryClient } from './client';
import { queryKeys } from './keys';

export { removeWallPhotos } from '@/repositories/wallPhoto';

/** 서명 주소는 하루짜리 — 그 전에 새로 받음 */
const STALE = 12 * 60 * 60_000;

/** 저장된 벽지 사진 경로 → 보여 줄 주소. 아직 올리지 않은 사진(기기 안 주소)은 그대로 */
export function useWallPhotoUri(photo: string | null): string | null {
  const local = isLocalPhoto(photo);
  const q = useQuery({
    queryKey: queryKeys.wallPhoto(photo ?? ''),
    queryFn: () => signWallPhoto(photo!),
    enabled: !!photo && !local,
    staleTime: STALE,
    refetchInterval: STALE,
  });
  return local ? photo : (q.data ?? null);
}

/** 꾸미기 화면에서 막 고른 사진 — blob: · data: · file: 주소 (저장된 경로에는 ':' 이 없음) */
export const isLocalPhoto = (photo: string | null): photo is string =>
  !!photo && photo.includes(':');

/** 고른 사진을 줄여 올리고 저장할 경로를 돌려줌 */
export async function saveWallPhoto(photo: {
  uri: string;
  width: number;
  height: number;
}): Promise<string> {
  const path = await uploadWallPhoto(await compressWallPhoto(photo));
  // 서재로 돌아갔을 때 다시 내려받는 동안 비지 않게 고른 사진을 먼저 보여 줌
  queryClient.setQueryData(queryKeys.wallPhoto(path), photo.uri);
  return path;
}
