import 'react-native-url-polyfill/auto';
import './webCryptoPolyfill';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { devTargetWarning, supabaseTarget, type SupabaseTarget } from '@/domain/supabaseTarget';

import projects from '../../supabase/projects.json';

/**
 * Supabase 클라이언트 — repositories/ 에서만 import 한다 (IMPLEMENTATION §2.3, ESLint 규칙으로 막음).
 * 환경변수는 EXPO_PUBLIC_* 로 주입 — 개발은 npm run start:local / start:dev (scripts/env-run.mjs, .env.localdb · .env.dev),
 * EAS 빌드는 프로필별 EAS environment. supabase/ENVIRONMENTS.md
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

/** 붙은 Supabase 환경 — local · dev · prod · unknown (domain/supabaseTarget, ref 는 supabase/projects.json) */
export const supabaseTargetName: SupabaseTarget = supabaseTarget(url, projects);

/** 로컬 Supabase(npx supabase start)에 붙어 있는지 */
export const isLocalSupabase = supabaseTargetName === 'local';

/** 개발 빌드가 운영 · 모르는 곳에 붙었으면 경고 문구 (운영 빌드에선 늘 null) */
export const devSupabaseWarning = devTargetWarning(__DEV__, supabaseTargetName);
if (devSupabaseWarning) console.warn(devSupabaseWarning);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  if (!url || !anonKey) {
    throw new Error(
      'Supabase 환경변수가 없습니다. npm run start:local 또는 start:dev 로 띄워 주세요 (.env.localdb · .env.dev, supabase/ENVIRONMENTS.md).',
    );
  }
  client = createClient(url, anonKey, {
    auth: {
      // 웹은 기본 localStorage, 네이티브는 AsyncStorage
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      // 카카오(브라우저 OAuth)는 code 를 받아 exchangeCodeForSession 으로 세션 교환
      flowType: 'pkce',
    },
  });

  // 앱이 앞으로 나와 있을 때만 토큰 자동 갱신 (Supabase RN 가이드)
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
  }
  return client;
}
