import { getSupabase } from '@/lib/supabase';

import type { AuthProvider } from './authTypes';

/**
 * 웹 로그인 — 세 provider 모두 Supabase OAuth 리다이렉트.
 * 돌아오면 detectSessionInUrl 이 세션을 잡고 onAuthStateChange 로 알려 줌.
 * 웹 Apple 로그인(Services ID)은 Phase 2.
 */
export async function isAppleSignInAvailable(): Promise<boolean> {
  return false;
}

export async function signInWith(provider: AuthProvider): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOutProviders(): Promise<void> {}
