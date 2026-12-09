import type { Session } from '@supabase/supabase-js';

import { resolveDevLogin } from '@/domain/devLogin';
import { getSupabase, isSupabaseConfigured, supabaseTargetName } from '@/lib/supabase';

import { signOutProviders } from './authProviders';
import { assertCanDiscard, discardLocalData } from './local/sync';

export type { Session };
export { AuthCancelledError, type AuthProvider } from './authTypes';
export {
  canReauthenticateApple,
  isAppleSignInAvailable,
  reauthenticateApple,
  signInWith,
} from './authProviders';

export async function getSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  return data.session;
}

/** 세션 변화 구독 — 반환값을 호출하면 구독 해제 */
export function subscribeSession(listener: (session: Session | null) => void): () => void {
  if (!isSupabaseConfigured) return () => {};
  const { data } = getSupabase().auth.onAuthStateChange((_event, session) => listener(session));
  return () => data.subscription.unsubscribe();
}

export { PendingChangesError, pendingBeforeSignOut } from './local/sync';

/**
 * 로그아웃 — 이 기기의 기록(로컬 DB)도 지움. 올리지 못한 변경이 남아 있으면
 * confirmedLoss 없이는 지우지 않고 PendingChangesError (확인 대화상자는 화면에서).
 */
export async function signOut(opts: { confirmedLoss?: boolean } = {}): Promise<void> {
  const userId = await assertCanDiscard(!!opts.confirmedLoss);
  await signOutProviders();
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
  await discardLocalData(userId);
}

/**
 * 개발용 이메일 로그인 (domain/devLogin) — 시뮬레이터에서 소셜 로그인 없이 들어가기.
 * 로컬 Supabase 는 샘플 계정(supabase/seeds/sample_1000.sql, `npm run db:sample`),
 * 원격 dev 프로젝트는 `.env.local` 의 EXPO_PUBLIC_DEV_LOGIN_EMAIL · EXPO_PUBLIC_DEV_LOGIN_PASSWORD (dev 대시보드에서 만든 테스트 계정).
 * prod 에선 늘 꺼짐.
 * 운영 빌드(__DEV__ false)에선 env 값을 읽지 않아 번들에도 들어가지 않음.
 */
export const devLogin = resolveDevLogin({
  isDev: __DEV__,
  target: supabaseTargetName,
  email: __DEV__ ? process.env.EXPO_PUBLIC_DEV_LOGIN_EMAIL : undefined,
  password: __DEV__ ? process.env.EXPO_PUBLIC_DEV_LOGIN_PASSWORD : undefined,
});

export const isDevSampleSignInAvailable = devLogin !== null;

export async function signInWithDevSample(): Promise<void> {
  if (!devLogin) throw new Error('개발 빌드에서만 쓸 수 있어요.');
  const { error } = await getSupabase().auth.signInWithPassword({
    email: devLogin.email,
    password: devLogin.password,
  });
  if (error) {
    throw new Error(
      devLogin.target === 'local'
        ? `${error.message}\n샘플 계정이 없으면 npm run db:sample 로 넣어 주세요.`
        : `${error.message}\n.env.local 의 EXPO_PUBLIC_DEV_LOGIN_EMAIL · PASSWORD 와 dev 프로젝트의 테스트 계정을 확인해 주세요.`,
    );
  }
}
