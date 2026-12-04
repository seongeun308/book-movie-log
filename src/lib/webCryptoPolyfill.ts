import * as Crypto from 'expo-crypto';

/**
 * React Native(Hermes)에는 WebCrypto 가 없어 Supabase PKCE 가
 * 검증값을 Math.random 으로 만들고 code_challenge 를 sha256 대신 plain 으로 보냄.
 * Supabase 가 쓰는 두 함수만 expo-crypto 로 채워 넣음.
 */
type MinimalCrypto = {
  getRandomValues?: typeof Crypto.getRandomValues;
  subtle?: { digest: (algorithm: string, data: BufferSource) => Promise<ArrayBuffer> };
};

const g = globalThis as unknown as { crypto?: MinimalCrypto };
const c: MinimalCrypto = g.crypto ?? {};
if (!g.crypto) g.crypto = c;

if (typeof c.getRandomValues !== 'function') {
  c.getRandomValues = Crypto.getRandomValues;
}
if (!c.subtle) {
  c.subtle = {
    digest: (algorithm, data) => {
      if (algorithm !== 'SHA-256') throw new Error(`지원하지 않는 해시: ${algorithm}`);
      return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
    },
  };
}
