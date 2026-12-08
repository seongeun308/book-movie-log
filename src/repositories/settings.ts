import { parseSettings, type AppSettings } from '@/domain/settings';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRow } from './local/db';
import { ensureLocalReady, requestSync } from './local/sync';

/** 내 설정 (profiles.settings) — 로그인 전이거나 행이 없으면 기본값 */
export async function fetchSettings(): Promise<AppSettings> {
  // 기기: 받아 둔 프로필에서 (오프라인에서도 설정 유지). 바꾸기는 온라인 전용
  if (LOCAL_DB_ENABLED) {
    const userId = await ensureLocalReady().catch(() => null);
    if (userId) return parseSettings((await readRow<any>('profiles', userId))?.settings);
  }
  const { data, error } = await getSupabase().from('profiles').select('settings').maybeSingle();
  if (error) throw new ApiError('internal', '설정을 불러오지 못했어요.');
  return parseSettings(data?.settings);
}

/** 설정 일부만 바꿈 — 다른 키(나중에 늘어날 설정)는 그대로 둠 */
export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new ApiError('bad_request', '로그인이 필요해요.');
  const { data: cur, error: readError } = await supabase
    .from('profiles')
    .select('settings')
    .eq('user_id', userId)
    .single();
  if (readError) throw new ApiError('internal', '설정을 불러오지 못했어요.');
  const raw = cur?.settings && typeof cur.settings === 'object' ? cur.settings : {};
  const next = { ...raw, ...patch };
  const { error } = await supabase
    .from('profiles')
    .update({ settings: next })
    .eq('user_id', userId);
  if (error) throw new ApiError('internal', '설정을 저장하지 못했어요.');
  requestSync(0);
  return parseSettings(next);
}
