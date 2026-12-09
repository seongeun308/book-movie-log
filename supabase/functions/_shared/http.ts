// 공용 응답 헬퍼 — 앱(네이티브)은 CORS 가 필요 없지만 웹 빌드를 위해 붙여 둠
import type { User } from 'npm:@supabase/supabase-js@2';

import { userClient } from './clients.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  // 웹 개발자 도구에서 구간별 시간(_shared/timing.ts)을 보이게
  'Access-Control-Expose-Headers': 'server-timing',
  'Timing-Allow-Origin': '*',
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...corsHeaders, ...headers } });
}

/** 앱이 사용자에게 보여 줄 수 있는 오류. code 로 화면 분기 (27) */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** 요청한 로그인 사용자 — 대부분의 함수는 id 만 씀 */
export type Caller = { id: string };

// 함수 인스턴스(워커) 하나에서 다시 씀 → getClaims 가 받아 온 공개키(JWKS)를 캐시
let claimsClient: ReturnType<typeof userClient> | null = null;

const bearer = (req: Request) => req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
const unauthorized = () => new HttpError(401, 'unauthorized', '다시 로그인한 뒤 시도해 주세요.');

/**
 * 로그인한 사용자만 받음. verify_jwt 는 앱에 들어 있는 anon 키(JWT)도 통과시키므로
 * 여기서 실제 사용자 토큰인지 확인함 → 비로그인 호출로 외부 API 할당량·공유 캐시를 쓰지 못하게.
 * getClaims: 비대칭 서명 키 프로젝트는 공개키로 서버 안에서 바로 검증(Auth 왕복 없음),
 * 옛 대칭 키(HS256) 프로젝트는 알아서 Auth 서버에 물음 — 어느 쪽이든 결과는 같음.
 */
async function requireCaller(req: Request): Promise<Caller> {
  const token = bearer(req);
  if (!token) throw unauthorized();
  claimsClient ??= userClient(new Request('http://local'));
  const { data, error } = await claimsClient.auth.getClaims(token);
  const claims = data?.claims;
  if (error || !claims?.sub || claims.role !== 'authenticated') throw unauthorized();
  return { id: claims.sub };
}

/** 최신 사용자 정보(연결된 소셜 계정 등)가 필요할 때만 — Auth 서버에 물음 */
async function requireUser(req: Request): Promise<User> {
  const { data, error } = await userClient(req).auth.getUser();
  if (error || !data.user) throw unauthorized();
  return data.user;
}

function wrap<T>(
  auth: (req: Request) => Promise<T>,
  fn: (req: Request, who: T) => Promise<Response>,
) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ code: 'method', message: 'POST 만 받습니다.' }, 405);
    try {
      return await fn(req, await auth(req));
    } catch (e) {
      if (e instanceof HttpError) return json({ code: e.code, message: e.message }, e.status);
      console.error(e);
      return json({ code: 'internal', message: '서버에서 문제가 생겼어요.' }, 500);
    }
  };
}

/** 로그인 사용자 요청 처리 — 토큰 검증만 (빠름) */
export const handle = (fn: (req: Request, caller: Caller) => Promise<Response>) =>
  wrap(requireCaller, fn);

/** 로그인 사용자 요청 처리 — Auth 서버의 최신 사용자 정보까지 (계정 삭제처럼 identities 가 필요할 때) */
export const handleWithUser = (fn: (req: Request, user: User) => Promise<Response>) =>
  wrap(requireUser, fn);

export async function readBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, 'bad_request', '요청 형식이 올바르지 않아요.');
  }
}

/** 외부 API 호출 — 시간 제한 + 실패 시 출처 이름을 담은 오류. init.signal 이 있으면 둘 중 먼저 끝나는 쪽 */
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 6000,
): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const res = await fetch(url, { ...init, signal });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  return (await res.json()) as T;
}

/** fetchJson 오류가 원본에 없음(404)인지 — 원본에서 사라진 항목을 실패와 구분 */
export const isNotFoundError = (e: unknown) => e instanceof Error && / 404$/.test(e.message);
