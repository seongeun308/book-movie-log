// 계정 삭제 때 소셜 로그인 연동 해지 — Apple 토큰 해지(App Store 심사 지침 5.1.1(v)) · 카카오 연결 끊기.
//
// 실패 정책: 해지가 실패해도 계정 · 데이터 삭제는 막지 않고 진행 (결과는 로그와 응답의 unlink 로 남김).
//   근거 — 사용자의 삭제 요청(개인정보 보호법 · 심사 지침의 "계정 삭제")이 우선이고, 외부 서비스 장애로
//   데이터를 남겨 두는 쪽이 더 나쁨. 연동은 사용자가 각 서비스 설정에서 직접 끊을 수도 있음
//   (Apple ID → 'Apple로 로그인' 사용 중단, 카카오 → 연결된 서비스 관리).
//   예외: 앱이 보낸 Apple 재인증이 다른 Apple ID 이면(apple_mismatch) 지우기 전에 400 — 사용자가 고를 수 있게.
//
// 로그에는 사용자 id · 토큰을 남기지 않음 (provider 와 결과 · HTTP 상태만).

/** Edge Function secret 이름 — 값은 사용자가 `supabase secrets set` 으로 등록 (README) */
export const APPLE_SECRET_NAMES = {
  teamId: 'APPLE_TEAM_ID',
  keyId: 'APPLE_KEY_ID',
  privateKey: 'APPLE_PRIVATE_KEY',
  clientId: 'APPLE_CLIENT_ID',
} as const;
export const KAKAO_ADMIN_KEY_NAME = 'KAKAO_ADMIN_KEY';

export type UnlinkResult =
  /** 해지함 (이미 끊긴 것 포함) */
  | 'revoked'
  /** 이 로그인 수단으로 연결된 적 없음 */
  | 'not_linked'
  /** 비밀값이 등록되지 않음 (로컬 · 등록 전) */
  | 'skipped_no_secret'
  /** Apple: 앱이 재인증 코드를 보내지 않음 (웹 · Android · 재인증 실패) */
  | 'skipped_no_code'
  | 'failed';

type Fetch = typeof fetch;
type Env = (name: string) => string | undefined;

const TIMEOUT_MS = 8000;

// ───────────────────────── Apple ─────────────────────────

export type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientId: string };

export function appleConfig(env: Env): AppleConfig | null {
  const c = {
    teamId: env(APPLE_SECRET_NAMES.teamId) ?? '',
    keyId: env(APPLE_SECRET_NAMES.keyId) ?? '',
    // 여러 줄 p8 을 한 줄(\n 이스케이프)로 등록해도 받게
    privateKey: (env(APPLE_SECRET_NAMES.privateKey) ?? '').replace(/\\n/g, '\n'),
    clientId: env(APPLE_SECRET_NAMES.clientId) ?? '',
  };
  return c.teamId && c.keyId && c.privateKey && c.clientId ? c : null;
}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const b64urlJson = (v: unknown) => b64url(new TextEncoder().encode(JSON.stringify(v)));

function pemToPkcs8(pem: string): Uint8Array {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/**
 * client_secret — Apple 문서 "Creating a client secret": ES256(P-256 · SHA-256) JWT,
 * header { alg, kid }, payload { iss: Team ID, iat, exp(최대 6개월), aud: https://appleid.apple.com, sub: client_id }.
 * 요청마다 5분짜리로 새로 만듦. WebCrypto ECDSA 서명은 r||s(64바이트)라 JWS 형식 그대로.
 */
export async function appleClientSecret(c: AppleConfig, now = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  const signingInput = `${b64urlJson({ alg: 'ES256', kid: c.keyId })}.${b64urlJson({
    iss: c.teamId,
    iat,
    exp: iat + 300,
    aud: 'https://appleid.apple.com',
    sub: c.clientId,
  })}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToPkcs8(c.privateKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${b64url(new Uint8Array(sig))}`;
}

/** id_token 의 sub (Apple 서버에서 TLS 로 직접 받은 값이라 서명 확인 없이 읽음) */
function jwtSub(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(part)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

export class AppleMismatchError extends Error {}

/**
 * Apple 토큰 해지 — Apple 문서 "Generate and validate tokens" · "Revoke tokens":
 * 1) POST https://appleid.apple.com/auth/token (code · grant_type=authorization_code) → refresh_token
 *    (code 는 5분 · 1회용. 네이티브 로그인은 redirect_uri 를 쓰지 않으므로 보내지 않음)
 * 2) POST https://appleid.apple.com/auth/revoke (token · token_type_hint=refresh_token) → 200
 * expectedSub(auth.identities 의 Apple id)와 재인증한 Apple ID 가 다르면 AppleMismatchError.
 */
export async function revokeApple(
  code: string,
  expectedSub: string,
  config: AppleConfig,
  doFetch: Fetch = fetch,
): Promise<UnlinkResult> {
  const form = async (extra: Record<string, string>) =>
    new URLSearchParams({
      client_id: config.clientId,
      client_secret: await appleClientSecret(config),
      ...extra,
    });

  const tokenRes = await doFetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: await form({ code, grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!tokenRes.ok) {
    console.error('apple token', tokenRes.status, await safeErrorCode(tokenRes));
    return 'failed';
  }
  const tokens = (await tokenRes.json()) as {
    refresh_token?: string;
    access_token?: string;
    id_token?: string;
  };
  const sub = tokens.id_token ? jwtSub(tokens.id_token) : null;
  if (sub !== expectedSub) throw new AppleMismatchError();

  const token = tokens.refresh_token ?? tokens.access_token;
  if (!token) {
    console.error('apple token: 응답에 토큰 없음');
    return 'failed';
  }
  const revokeRes = await doFetch('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: await form({
      token,
      token_type_hint: tokens.refresh_token ? 'refresh_token' : 'access_token',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!revokeRes.ok) {
    console.error('apple revoke', revokeRes.status, await safeErrorCode(revokeRes));
    return 'failed';
  }
  return 'revoked';
}

// ───────────────────────── 카카오 ─────────────────────────

/**
 * 카카오 연결 끊기 — 카카오 로그인 REST API "연결 해제", 서비스 앱 어드민 키 방식:
 * POST https://kapi.kakao.com/v1/user/unlink, Authorization: KakaoAK {어드민 키},
 * target_id_type=user_id · target_id={회원번호}. 카카오 문서: 탈퇴 과정에 연결 해제 요청을 반드시 포함.
 * -101(앱에 연결되지 않은 사용자 — 이미 끊김)은 성공으로 봄.
 */
export async function unlinkKakao(
  kakaoUserId: string,
  adminKey: string,
  doFetch: Fetch = fetch,
): Promise<UnlinkResult> {
  if (!/^\d+$/.test(kakaoUserId)) {
    console.error('kakao unlink: 회원번호 형식이 아님');
    return 'failed';
  }
  const res = await doFetch('https://kapi.kakao.com/v1/user/unlink', {
    method: 'POST',
    headers: {
      Authorization: `KakaoAK ${adminKey}`,
      'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
    },
    body: new URLSearchParams({ target_id_type: 'user_id', target_id: kakaoUserId }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.ok) return 'revoked';
  const code = await safeErrorCode(res);
  if (code === -101) return 'revoked';
  console.error('kakao unlink', res.status, code);
  return 'failed';
}

// ───────────────────────── 공통 ─────────────────────────

/** 오류 응답에서 코드만 (본문 전체는 로그에 남기지 않음) */
async function safeErrorCode(res: Response): Promise<string | number | null> {
  try {
    const body = (await res.json()) as { error?: string; code?: number };
    return body.code ?? body.error ?? null;
  } catch {
    return null;
  }
}

type Identity = {
  provider: string;
  id?: string;
  identity_data?: Record<string, unknown> | null;
};

/** auth.identities 의 그 provider 사용자 id (Apple sub · 카카오 회원번호) */
export function providerUserId(identities: readonly Identity[] | undefined, provider: string) {
  const i = identities?.find((x) => x.provider === provider);
  if (!i) return null;
  const d = i.identity_data ?? {};
  const v = d.provider_id ?? d.sub ?? i.id;
  return v == null ? null : String(v);
}

/** 실패해도 던지지 않음 — 삭제는 진행 (AppleMismatchError 만 위로) */
export async function safely(
  provider: string,
  run: () => Promise<UnlinkResult>,
): Promise<UnlinkResult> {
  try {
    const r = await run();
    if (r !== 'revoked') console.warn(`unlink ${provider}: ${r}`);
    return r;
  } catch (e) {
    if (e instanceof AppleMismatchError) throw e;
    console.error(`unlink ${provider}: failed`, e instanceof Error ? e.name : 'error');
    return 'failed';
  }
}
