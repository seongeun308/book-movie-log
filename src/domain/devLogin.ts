/**
 * 개발용 이메일 로그인 — 시뮬레이터에서 소셜 로그인 없이 들어가기 위한 버튼(01 · W9)을 보여 줄지, 어느 계정으로 들어갈지.
 *
 * - 개발 빌드(__DEV__)에서만. 운영 빌드에선 늘 꺼짐.
 * - local(로컬 스택): 따로 정하지 않으면 시드 샘플 계정(supabase/seeds/sample_1000.sql).
 * - dev(원격 개발 프로젝트): `.env.local` 의 EXPO_PUBLIC_DEV_LOGIN_EMAIL · EXPO_PUBLIC_DEV_LOGIN_PASSWORD 가
 *   둘 다 있을 때만 (dev 프로젝트 대시보드에서 만든 테스트 계정). 기본값은 두지 않음.
 * - prod · unknown: 늘 꺼짐 — 운영 DB 에는 개발용 로그인을 두지 않음.
 */
import type { SupabaseTarget } from './supabaseTarget';

export const LOCAL_SAMPLE_LOGIN = {
  email: 'sample@local.test',
  password: 'sample-local-only',
} as const;

export type DevLoginInput = {
  isDev: boolean;
  target: SupabaseTarget;
  email?: string | null;
  password?: string | null;
};

export type DevLogin = {
  email: string;
  password: string;
  target: 'local' | 'dev';
};

export function resolveDevLogin(input: DevLoginInput): DevLogin | null {
  if (!input.isDev) return null;
  const { target } = input;
  if (target !== 'local' && target !== 'dev') return null;
  const email = input.email?.trim() || null;
  const password = input.password || null;
  if (email && password) return { email, password, target };
  if (target === 'local') return { ...LOCAL_SAMPLE_LOGIN, target };
  return null;
}

/** 버튼 아래 작은 글씨 — 어느 DB 로 들어가는지 헷갈리지 않게 */
export function devLoginCaption(login: Pick<DevLogin, 'target'>): string {
  return login.target === 'local' ? '개발용 · 로컬 Supabase' : '개발용 · 원격 dev 프로젝트';
}
