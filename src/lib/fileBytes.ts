import { File } from 'expo-file-system';

/** 로컬 파일(사진 압축본 등)을 업로드용 바이트로 — 웹은 fileBytes.web.ts */
export function readFileBytes(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}
