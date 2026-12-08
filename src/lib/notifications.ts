import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  clearLastNotificationResponseAsync,
  DEFAULT_ACTION_IDENTIFIER,
  getAllScheduledNotificationsAsync,
  getLastNotificationResponseAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { isInternalUrl, type PlannedNotification } from '@/domain/reminder';

/**
 * 로컬 알림 (18 설정 '알림') — 서버 푸시 없이 기기에서 예약 (expo-notifications).
 * 예약 id 는 'reading-*' · 'recap' 처럼 종류별 접두어 → 종류마다 통째로 바꿔 끼움.
 * 웹은 notifications.web.ts (지원하지 않음).
 */
export const NOTIFICATIONS_SUPPORTED = true;

/** Android 알림 채널 — 진동 권한(VIBRATE)을 막아 두어 진동은 끔 (app.json blockedPermissions) */
const CHANNEL_ID = 'reminders';

let configured = false;
let channelReady: Promise<unknown> | null = null;

/** 앱을 켤 때 한 번 — 앱을 쓰는 중에 온 알림도 배너로 */
export function configureNotifications() {
  if (configured) return;
  configured = true;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  void ensureChannel();
}

function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= setNotificationChannelAsync(CHANNEL_ID, {
    name: '기록 알림',
    description: '읽는 중인 책 리마인드 · 연말 리캡',
    importance: AndroidImportance.DEFAULT,
    enableVibrate: false,
    showBadge: false,
  }).catch(() => undefined);
  return channelReady;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

function toState(p: NotificationPermissionsStatus): PermissionState {
  if (Platform.OS === 'ios' && p.ios) {
    const s = p.ios.status;
    if (
      s === IosAuthorizationStatus.AUTHORIZED ||
      s === IosAuthorizationStatus.PROVISIONAL ||
      s === IosAuthorizationStatus.EPHEMERAL
    )
      return 'granted';
    return s === IosAuthorizationStatus.NOT_DETERMINED ? 'undetermined' : 'denied';
  }
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export async function notificationPermission(): Promise<PermissionState> {
  return toState(await getPermissionsAsync());
}

/** 권한 묻기 — 이미 거절했으면 시스템 창이 뜨지 않고 'denied' (Android 13+ 는 채널이 있어야 창이 뜸) */
export async function requestNotificationPermission(): Promise<PermissionState> {
  await ensureChannel();
  const cur = await getPermissionsAsync();
  if (toState(cur) !== 'undetermined') return toState(cur);
  return toState(
    await requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    }),
  );
}

/** 이 종류(id 접두어)의 예약을 모두 지우고 plan 으로 바꿔 끼움. 이미 지난 시각은 건너뜀 */
export async function replaceScheduled(
  prefix: 'reading' | 'recap',
  plan: readonly PlannedNotification[],
): Promise<void> {
  await ensureChannel();
  const existing = await getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => n.identifier.startsWith(prefix))
      .map((n) => cancelScheduledNotificationAsync(n.identifier)),
  );
  const now = Date.now();
  for (const p of plan) {
    const [y, m, d] = p.date.split('-').map(Number);
    const at = new Date(y, m - 1, d, p.hour, p.minute, 0, 0);
    if (at.getTime() <= now) continue;
    await scheduleNotificationAsync({
      identifier: p.id,
      content: { title: p.title, body: p.body, data: { url: p.url } },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: CHANNEL_ID,
      },
    });
  }
}

/** 로그아웃 등 — 이 앱이 잡아 둔 알림을 모두 지움 */
export async function cancelAllScheduled(): Promise<void> {
  await cancelAllScheduledNotificationsAsync();
}

function urlOf(response: NotificationResponse | null): string | null {
  if (!response || response.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return null;
  const url = response.notification.request.content.data?.url;
  return isInternalUrl(url) ? url : null;
}

let initial: Promise<string | null> | null = null;

/** 앱이 꺼져 있을 때 알림을 눌러 열었으면 그 주소 (한 번만 읽고 지움) — 앱 시작 화면보다 먼저 */
export function initialNotificationUrl(): Promise<string | null> {
  initial ??= getLastNotificationResponseAsync()
    .then(async (r) => {
      const url = urlOf(r);
      if (r) await clearLastNotificationResponseAsync().catch(() => undefined);
      return url;
    })
    .catch(() => null);
  return initial;
}

/** 앱이 켜져 있을 때 알림을 누르면 */
export function onNotificationTap(listener: (url: string) => void): () => void {
  const sub = addNotificationResponseReceivedListener((r) => {
    const url = urlOf(r);
    if (url) listener(url);
  });
  return () => sub.remove();
}
