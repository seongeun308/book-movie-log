import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import type { ReminderPrefs } from '@/domain/reminder';
import { Alert } from '@/lib/alert';
import {
  notificationPermission,
  requestNotificationPermission,
  type PermissionState,
} from '@/lib/notifications';
import { useReminderPrefs, useUpdateReminderPrefs } from '@/queries/reminders';

/**
 * 18 설정 '알림' 행 — 켤 때 알림 권한을 묻고, 거절돼 있으면 기기 설정으로 안내.
 * 기기 설정에서 알림을 끈 채로 돌아오면 permission 이 'denied' 로 바뀌어 행에 안내가 보임.
 */
export function useReminderSettings() {
  const prefs = useReminderPrefs();
  const update = useUpdateReminderPrefs();
  const [permission, setPermission] = useState<PermissionState | null>(null);

  useEffect(() => {
    const check = () => void notificationPermission().then(setPermission, () => undefined);
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const askOpenSettings = () =>
    Alert.alert('알림이 꺼져 있어요', '기기 설정에서 이 앱의 알림을 허용하면 켤 수 있어요.', [
      { text: '취소', style: 'cancel' },
      { text: '설정 열기', onPress: () => void Linking.openSettings() },
    ]);

  /** 켜기는 권한을 받은 뒤에만, 끄기는 바로 */
  const toggle = async (key: 'reading' | 'recap', on: boolean) => {
    if (!on) {
      update.mutate({ [key]: false } as Partial<ReminderPrefs>);
      return;
    }
    const state = await requestNotificationPermission().catch(() => 'denied' as const);
    setPermission(state);
    if (state !== 'granted') {
      askOpenSettings();
      return;
    }
    update.mutate({ [key]: true } as Partial<ReminderPrefs>);
  };

  const setTime = (time: string) => update.mutate({ time });

  /** 켜 두었는데 기기 설정에서 알림이 꺼진 상태 */
  const blocked = permission === 'denied' && (prefs.reading || prefs.recap);

  return { prefs, toggle, setTime, blocked, askOpenSettings };
}
