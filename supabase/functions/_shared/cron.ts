// cron 전용 함수(refresh-works) 인증 — 사용자 JWT 가 아니라 Supabase secret CRON_SECRET 과 같은 값을
// x-cron-secret 헤더로 받았을 때만. pg_cron 이 Vault 에 넣어 둔 같은 값을 보냄 (마이그레이션 20261220000000).
// 아무나 불러 외부 API 한도를 쓰지 못하게, 비밀값이 없거나 짧으면 항상 거절(fail closed).

/** 비밀값 최소 길이 — `openssl rand -hex 32`(64자)로 만들도록 안내 */
const MIN_SECRET_LENGTH = 32;

async function sha256(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/**
 * 상수 시간 비교 — 두 값을 SHA-256 으로 같은 길이(32바이트)로 만든 뒤 모든 바이트를 XOR 로 비교.
 * 길이 차이나 앞부분 일치로 응답 시간이 달라지지 않음.
 */
export async function timingSafeEqualText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function isCronRequest(req: Request): Promise<boolean> {
  const expected = Deno.env.get('CRON_SECRET') ?? '';
  const given = req.headers.get('x-cron-secret') ?? '';
  // 비교는 항상 함 (비밀값이 없을 때도 같은 일을 하도록)
  const same = await timingSafeEqualText(given, expected);
  return expected.length >= MIN_SECRET_LENGTH && given.length > 0 && same;
}
