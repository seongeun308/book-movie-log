import type { AppSettings } from '@/domain/settings';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import { useSession, useSignOut } from '@/queries/auth';
import { useSettings, useUpdateSettings } from '@/queries/settings';

/** 18 · W8 설정 — 서버 설정 바꾸기와 로그아웃 확인 */
export function useSettingsModel() {
  const settings = useSettings();
  const update = useUpdateSettings();
  const { session } = useSession();
  const signOut = useSignOut();

  const change = (patch: Partial<AppSettings>) =>
    update.mutate(patch, { onError: (e) => showSaveError(e, { retry: () => change(patch) }) });

  const confirmSignOut = () => {
    Alert.alert('로그아웃할까요?', undefined, [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: () =>
          signOut.mutate(undefined, {
            onError: (e) => Alert.alert('로그아웃하지 못했어요', e.message),
          }),
      },
    ]);
  };

  return { settings, session, change, confirmSignOut };
}
