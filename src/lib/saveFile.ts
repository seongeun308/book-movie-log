import { File, Paths } from 'expo-file-system';

import { shareFile } from './shareFile';

/**
 * 글 파일 하나를 만들어 공유 시트로 넘김 (iOS · Android — expo-file-system + lib/shareFile).
 * 캐시 폴더에 쓰고, 사용자가 "파일에 저장" · AirDrop · 메일 등을 고름. 닫으면 false
 */
export async function saveTextFile(name: string, text: string, mimeType: string): Promise<boolean> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  return shareFile(file.uri, { mimeType, title: name });
}
