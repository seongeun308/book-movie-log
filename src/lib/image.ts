import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitWithin } from '@/domain/cover';
import { spinePhotoSize } from '@/domain/spinePhoto';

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
