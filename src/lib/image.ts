import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitWithin } from '@/domain/cover';
import { WALL_PHOTO_MAX_BYTES, WALL_PHOTO_MAX_SIDE } from '@/domain/decor';
import { spinePhotoSize } from '@/domain/spinePhoto';

import { readFileBytes } from './fileBytes';

/** 업로드용 압축본 — 긴 변 1200px, JPEG 0.75 (Storage 1MB 제한 안) */
export async function compressForUpload(
  uri: string,
  width: number,
  height: number,
): Promise<string> {
  const size = fitWithin(width, height);
  const context = ImageManipulator.manipulate(uri);
  if (size.width !== width || size.height !== height) context.resize(size);
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  return result.uri;
}

/** 책등 사진 — 고른 틀만큼 잘라 세로 900px 이하로 줄인 JPEG (domain/spinePhoto) */
export async function cropSpineForUpload(
  uri: string,
  crop: { originX: number; originY: number; width: number; height: number },
): Promise<string> {
  const size = spinePhotoSize(crop.width, crop.height);
  const context = ImageManipulator.manipulate(uri).crop(crop);
  if (size.width !== crop.width || size.height !== crop.height) context.resize(size);
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return result.uri;
}

/** 벽지 사진 — 화면 가득 깔리므로 표지보다 크게(긴 변 2000px). 1MB 를 넘으면 화질을 낮춰 다시 */
export async function compressWallPhoto(photo: {
  uri: string;
  width: number;
  height: number;
}): Promise<string> {
  const size = fitWithin(photo.width, photo.height, WALL_PHOTO_MAX_SIDE);
  const context = ImageManipulator.manipulate(photo.uri);
  if (size.width !== photo.width || size.height !== photo.height) context.resize(size);
  const image = await context.renderAsync();
  for (const compress of [0.8, 0.65, 0.5, 0.35]) {
    const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress });
    if ((await readFileBytes(uri)).byteLength <= WALL_PHOTO_MAX_BYTES) return uri;
  }
  throw new Error('사진이 너무 커요. 다른 사진을 골라 주세요.');
}
