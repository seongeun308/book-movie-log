import { getSupabase } from '@/lib/supabase';

import { signOutProviders } from './authProviders';
import { ApiError, toApiError } from './errors';

export type Profile = {
  nickname: string | null;
  /** 가입 시각 (timestamptz) */
  createdAt: string | null;
};

/** 17 MY 프로필 — 행이 없으면 빈 값 */
export async function fetchProfile(): Promise<Profile> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('nickname, created_at')
    .maybeSingle();
  if (error) throw new ApiError('internal', '프로필을 불러오지 못했어요.');
  return { nickname: data?.nickname ?? null, createdAt: data?.created_at ?? null };
}

export async function updateNickname(nickname: string | null): Promise<void> {
  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new ApiError('bad_request', '로그인이 필요해요.');
  const { error } = await supabase.from('profiles').update({ nickname }).eq('user_id', userId);
  if (error) throw new ApiError('internal', '닉네임을 저장하지 못했어요.');
}

/**
 * 18 계정 삭제 — Edge Function `delete-account` 가 호출자 JWT 로 본인을 확인한 뒤
 * auth 사용자·데이터·사진을 지움. 서버에서 사용자가 사라졌으므로 기기 세션만 정리.
 */
export async function deleteAccount(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: true } });
  if (error) throw await toApiError(error);
  await signOutProviders();
  await supabase.auth.signOut({ scope: 'local' });
}
