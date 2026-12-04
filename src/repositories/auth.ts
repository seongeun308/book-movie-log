import type { Session } from '@supabase/supabase-js';

import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';

import { signOutProviders } from './authProviders';

export type { Session };
export { AuthCancelledError, type AuthProvider } from './authTypes';
export { isAppleSignInAvailable, signInWith } from './authProviders';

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

export async function signOut(): Promise<void> {
  await signOutProviders();
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}
