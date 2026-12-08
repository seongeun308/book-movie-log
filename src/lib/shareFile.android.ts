import * as Sharing from 'expo-sharing';

/**
 * Android 공유 — RN Share 는 Android 에서 url(파일)을 무시하고 글자만 보냄 →
 * expo-sharing 이 FileProvider content:// 로 ACTION_SEND 인텐트를 띄움
 * (인스타그램 스토리 · 메시지 · 드라이브 저장 등은 사용자가 고름).
 * Android 는 무엇을 골랐는지 알려 주지 않아 띄우기만 하면 true.
 */
export async function shareFile(
  uri: string,
  { mimeType, title }: { mimeType: string; title?: string },
): Promise<boolean> {
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: title });
  return true;
}
