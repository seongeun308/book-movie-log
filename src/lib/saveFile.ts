import { File, Paths } from 'expo-file-system';
import { Share } from 'react-native';

/**
 * 글 파일 하나를 만들어 공유 시트로 넘김 (iOS — 새 네이티브 모듈 없이 expo-file-system + RN Share).
 * 캐시 폴더에 쓰고, 사용자가 "파일에 저장" · AirDrop · 메일 등을 고름. 닫으면 false
 */
export async function saveTextFile(
  name: string,
  text: string,
  _mimeType: string,
): Promise<boolean> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  const result = await Share.share({ url: file.uri, title: name });
  return result.action === Share.sharedAction;
}
