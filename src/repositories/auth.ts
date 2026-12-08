import type { Session } from '@supabase/supabase-js';

import { getSupabase, isLocalSupabase, isSupabaseConfigured } from '@/lib/supabase';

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
 * 개발용 샘플 계정 (supabase/seeds/sample_1000.sql, `npm run db:sample` 로 넣음).
 * 로컬 Supabase 엔 소셜 로그인이 없어서 비밀번호로 들어감. 운영 빌드(__DEV__ false)나 원격 Supabase 에선 꺼짐.
 */
export const isDevSampleSignInAvailable = __DEV__ && isLocalSupabase;

const DEV_SAMPLE_EMAIL = 'sample@local.test';
const DEV_SAMPLE_PASSWORD = 'sample-local-only';

export async function signInWithDevSample(): Promise<void> {
  if (!isDevSampleSignInAvailable)
    throw new Error('개발 모드 + 로컬 Supabase 에서만 쓸 수 있어요.');
  const { error } = await getSupabase().auth.signInWithPassword({
    email: DEV_SAMPLE_EMAIL,
    password: DEV_SAMPLE_PASSWORD,
  });
  if (error) {
    throw new Error(`${error.message}\n샘플 계정이 없으면 npm run db:sample 로 넣어 주세요.`);
  }
}
