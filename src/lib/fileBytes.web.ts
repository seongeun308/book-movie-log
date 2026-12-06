/**
 * 웹 — expo-file-system 은 웹을 지원하지 않음.
 * 사진 선택·압축 결과는 blob:/data: 주소라 fetch 로 바로 읽음.
 */
export async function readFileBytes(uri: string): Promise<ArrayBuffer> {
  const res = await fetch(uri);
  if (!res.ok) throw new Error('파일을 읽지 못했어요.');
  return res.arrayBuffer();
}
