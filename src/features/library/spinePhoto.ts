import { router } from 'expo-router';

import { showActions } from '@/lib/actionSheet';
import { isWeb } from '@/lib/responsive';
import { pickCoverPhoto } from '@/features/work/coverActions';

import type { SpinePhotoParams } from './SpinePhotoScreen';

/** 시트가 닫히는 애니메이션 뒤에 다음 화면을 띄움 (iOS 는 닫히는 중에 띄운 화면을 무시) */
const AFTER_CLOSE_MS = 400;

/**
 * 11 책등 사진 — 카메라 또는 앨범에서 사진을 받아 틀 맞추기 화면(/spine-photo)으로.
 * closeFirst: 시트(책등 색)에서 부를 때 — 사진을 고른 뒤 시트를 닫고 넘어감.
 */
export async function startSpinePhoto(
  workId: string,
  source: 'camera' | 'library',
  { closeFirst = false }: { closeFirst?: boolean } = {},
) {
  const photo = await pickCoverPhoto(source);
  if (!photo || !photo.width || !photo.height) return;
  const params: SpinePhotoParams = {
    workId,
    uri: photo.uri,
    width: String(photo.width),
    height: String(photo.height),
  };
  const go = () => router.push({ pathname: '/spine-photo', params });
  if (closeFirst) {
    router.back();
    setTimeout(go, isWeb ? 0 : AFTER_CLOSE_MS);
  } else go();
}

/** 길게 누르기 메뉴에서 — 카메라 / 앨범 고르기 (웹은 파일 고르기 바로) */
export function chooseSpinePhoto(workId: string, title: string) {
  if (isWeb) {
    void startSpinePhoto(workId, 'library');
    return;
  }
  showActions(
    `${title} · 책등 사진`,
    [
      { label: '카메라로 찍기', onPress: () => void startSpinePhoto(workId, 'camera') },
      { label: '앨범에서 고르기', onPress: () => void startSpinePhoto(workId, 'library') },
    ],
    { waitForDismiss: true },
  );
}
