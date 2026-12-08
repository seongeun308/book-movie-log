import { Share } from 'react-native';

/**
 * 파일 하나를 공유 시트로 넘김 (iOS — RN Share 의 url).
 * Android 는 shareFile.android.ts (RN Share 가 파일을 못 넘김).
 * 사용자가 무언가 골랐으면 true, 닫으면 false.
 */
export async function shareFile(
  uri: string,
  { title }: { mimeType: string; title?: string },
): Promise<boolean> {
  const result = await Share.share({ url: uri, title });
  return result.action === Share.sharedAction;
}
