/**
 * 개발용 이메일 로그인 — 시뮬레이터에서 소셜 로그인 없이 들어가기 위한 버튼(01 · W9)을 보여 줄지, 어느 계정으로 들어갈지.
 *
 * - 개발 빌드(__DEV__)에서만. 운영 빌드에선 늘 꺼짐.
 * - 로컬 Supabase: 따로 정하지 않으면 시드 샘플 계정(supabase/seeds/sample_1000.sql).
 * - 원격 Supabase: `.env.local` 의 EXPO_PUBLIC_DEV_LOGIN_EMAIL · EXPO_PUBLIC_DEV_LOGIN_PASSWORD 가 둘 다 있을 때만
 *   (대시보드 Authentication → Add user 로 만든 테스트 계정). 기본값은 두지 않음.
 */

export const LOCAL_SAMPLE_LOGIN = {
  email: 'sample@local.test',
  password: 'sample-local-only',
} as const;

export type DevLoginInput = {
  isDev: boolean;
  isLocalSupabase: boolean;
  email?: string | null;
  password?: string | null;
};

export type DevLogin = {
  email: string;
  password: string;
  /** 'local' = 로컬 Supabase, 'remote' = 원격 프로젝트 */
  target: 'local' | 'remote';
};

export function resolveDevLogin(input: DevLoginInput): DevLogin | null {
  if (!input.isDev) return null;
  const email = input.email?.trim() || null;
  const password = input.password || null;
  const target = input.isLocalSupabase ? 'local' : 'remote';
  if (email && password) return { email, password, target };
  if (input.isLocalSupabase) return { ...LOCAL_SAMPLE_LOGIN, target };
  return null;
}

/** 버튼 아래 작은 글씨 — 어느 DB 로 들어가는지 헷갈리지 않게 */
export function devLoginCaption(login: Pick<DevLogin, 'target'>): string {
  return login.target === 'local'
    ? '개발용 · 로컬 Supabase'
    : '개발용 · 원격 Supabase (운영 DB에 기록돼요)';
}
