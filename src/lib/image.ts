import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { fitWithin } from '@/domain/cover';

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
