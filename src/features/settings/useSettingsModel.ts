import type { AppSettings } from '@/domain/settings';
import { signOutConfirm } from '@/domain/sync';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import { PendingChangesError, pendingBeforeSignOut, useSession, useSignOut } from '@/queries/auth';
import { useSettings, useUpdateSettings } from '@/queries/settings';

/** 18 · W8 설정 — 서버 설정 바꾸기와 로그아웃 확인 */
export function useSettingsModel() {
  const settings = useSettings();
  const update = useUpdateSettings();
  const { session } = useSession();
  const signOut = useSignOut();

  const change = (patch: Partial<AppSettings>) =>
    update.mutate(patch, { onError: (e) => showSaveError(e, { retry: () => change(patch) }) });

  /** 확인 대화상자 — 올리지 못한 변경이 남아 있으면 사라진다고 알리고, 취소면 아무것도 지우지 않음 */
  const askSignOut = (pending: number) => {
    const c = signOutConfirm(pending);
    Alert.alert(c.title, c.message, [
      { text: '취소', style: 'cancel' },
      {
        text: c.confirmLabel,
        style: 'destructive',
        onPress: () =>
          signOut.mutate(
            { confirmedLoss: pending > 0 },
            {
              onError: (e) =>
                e instanceof PendingChangesError
                  ? askSignOut(e.pending) // 확인 사이에 새 변경이 생김 — 건수를 다시 물음
                  : Alert.alert('로그아웃하지 못했어요', e.message),
            },
          ),
      },
    ]);
  };

  // 남은 변경이 있으면 먼저 올려 보고(온라인이면), 그래도 남은 건수로 물음
  const confirmSignOut = () => {
    pendingBeforeSignOut().then(askSignOut, () => askSignOut(0));
  };

  return { settings, session, change, confirmSignOut };
}
