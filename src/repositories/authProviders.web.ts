import { getSupabase } from '@/lib/supabase';

import type { AuthProvider } from './authTypes';

/**
 * 웹 로그인 (W9) — 카카오·Google·Apple 모두 Supabase OAuth 리다이렉트(PKCE).
 * 지금 주소의 origin 으로 돌아오면 detectSessionInUrl 이 ?code= 를 세션으로 바꾸고 onAuthStateChange 로 알려 줌.
 * Apple 은 Supabase Apple provider 에 Services ID·Secret Key 를 넣어야 동작 (사용자 설정).
 */

/**
 * 웹 Apple 로그인 켜기 — 유료 개발자 계정·Services ID 설정 전이라 꺼 둠.
 * 설정을 마치면 true 로 바꾸면 W9 에 "Apple로 계속하기" 가 다시 나옴.
 */
const WEB_APPLE_ENABLED = false;

export async function isAppleSignInAvailable(): Promise<boolean> {
  return WEB_APPLE_ENABLED;
}

export async function signInWith(provider: AuthProvider): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOutProviders(): Promise<void> {}

/** 웹은 Apple 재인증(코드 받기)을 하지 않음 — 계정 삭제는 코드 없이 진행 (domain/accountDeletion) */
export async function reauthenticateApple(): Promise<string | null> {
  return null;
}

export async function canReauthenticateApple(): Promise<boolean> {
  return false;
}
