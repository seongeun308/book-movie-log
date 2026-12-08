import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { getSupabase } from '@/lib/supabase';

import { AuthCancelledError, type AuthProvider } from './authTypes';

/**
 * 네이티브(iOS·Android) 로그인
 * - Google·Apple: 기기에서 ID 토큰을 받아 signInWithIdToken
 * - 카카오: 인앱 브라우저 OAuth(PKCE) → 앱 scheme으로 돌아온 code를 세션으로 교환
 */

/**
 * Apple 로그인은 유료 Apple Developer Program 가입 후 켬 (docs M1-SETUP §4).
 * 켤 때: app.config.ts 에 ios.usesAppleSignIn 추가 + 이 값을 true 로.
 */
const APPLE_SIGN_IN_ENABLED = false;

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (!APPLE_SIGN_IN_ENABLED || Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync();
}

export async function signInWith(provider: AuthProvider): Promise<void> {
  switch (provider) {
    case 'google':
      return signInWithGoogle();
    case 'apple':
      return signInWithApple();
    case 'kakao':
      return signInWithKakao();
  }
}

/** 로그아웃 시 Google 계정 선택도 풀어서 다음에 다른 계정을 고를 수 있게 */
export async function signOutProviders(): Promise<void> {
  if (googleConfigured) await GoogleSignin.signOut().catch(() => {});
}

/**
 * 계정 삭제 전 Apple 재인증 (iOS) — 서버가 Apple 토큰을 해지할 1회용 authorizationCode(5분)를 받음.
 * 취소하면 AuthCancelledError. 재인증을 띄울 수 없는 기기면 null.
 */
export async function reauthenticateApple(): Promise<string | null> {
  if (!(await canReauthenticateApple())) return null;
  try {
    const credential = await AppleAuthentication.signInAsync();
    return credential.authorizationCode;
  } catch (e) {
    if (e instanceof Error && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') {
      throw new AuthCancelledError();
    }
    throw e;
  }
}

/** Apple 재인증을 띄울 수 있는지 — 로그인 켜기 여부와 상관없이 iOS 기기면 (이미 Apple 로 가입한 사용자용) */
export async function canReauthenticateApple(): Promise<boolean> {
  return Platform.OS === 'ios' && AppleAuthentication.isAvailableAsync();
}

let googleConfigured = false;

function configureGoogle() {
  if (googleConfigured) return;
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!webClientId || (Platform.OS === 'ios' && !iosClientId)) {
    throw new Error('Google 로그인 환경변수가 없습니다. .env 를 확인해 주세요.');
  }
  // webClientId 를 주어야 ID 토큰의 aud 가 Supabase 에 등록한 웹 클라이언트가 됨
  GoogleSignin.configure({ webClientId, iosClientId });
  googleConfigured = true;
}

async function signInWithGoogle() {
  configureGoogle();
  let idToken: string | null;
  try {
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) throw new AuthCancelledError();
    idToken = response.data.idToken;
  } catch (e) {
    if (
      isErrorWithCode(e) &&
      (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)
    ) {
      throw new AuthCancelledError();
    }
    throw e;
  }
  if (!idToken) throw new Error('Google ID 토큰을 받지 못했습니다.');
  // iOS Google SDK 는 nonce 를 지원하지 않음 → Supabase Google provider 의 "Skip nonce check" 필요
  const { error } = await getSupabase().auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });
  if (error) throw error;
}

async function signInWithApple() {
  // Apple 에는 해시한 nonce, Supabase 에는 원본 nonce
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let identityToken: string | null;
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    identityToken = credential.identityToken;
  } catch (e) {
    if (e instanceof Error && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') {
      throw new AuthCancelledError();
    }
    throw e;
  }
  if (!identityToken) throw new Error('Apple ID 토큰을 받지 못했습니다.');
  const { error } = await getSupabase().auth.signInWithIdToken({
    provider: 'apple',
    token: identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;
}

async function signInWithKakao() {
  const supabase = getSupabase();
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'kakao',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') throw new AuthCancelledError();

  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  if (!code) {
    const description = queryParams?.error_description ?? queryParams?.error;
    if (queryParams?.error === 'access_denied') throw new AuthCancelledError();
    throw new Error(
      typeof description === 'string' ? description : '카카오 로그인에 실패했습니다.',
    );
  }
  const exchanged = await supabase.auth.exchangeCodeForSession(code);
  if (exchanged.error) throw exchanged.error;
}
