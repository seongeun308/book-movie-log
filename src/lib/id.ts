import { getRandomBytes } from 'expo-crypto';
import { v7 } from 'uuid';

/**
 * 클라이언트에서 만드는 UUID v7 (IMPLEMENTATION §2.3 — 오프라인 큐 재전송 대비).
 * 시간순 정렬이 되어 인덱스에도 유리. RN 에 crypto.getRandomValues 가 없을 수 있어 expo-crypto 로 난수를 넘김.
 */
export function newId(): string {
  return v7({ random: getRandomBytes(16) });
}
