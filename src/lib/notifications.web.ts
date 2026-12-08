import type { PlannedNotification } from '@/domain/reminder';

/** 웹 — 로컬 예약 알림을 쓰지 않음 (설정 W8 에서 "앱에서 설정" 안내). 같은 모양의 빈 함수만 */
export const NOTIFICATIONS_SUPPORTED = false;

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export function configureNotifications() {}

export async function notificationPermission(): Promise<PermissionState> {
  return 'denied';
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  return 'denied';
}

export async function replaceScheduled(
  _prefix: 'reading' | 'recap',
  _plan: readonly PlannedNotification[],
): Promise<void> {}

export async function cancelAllScheduled(): Promise<void> {}

export function initialNotificationUrl(): Promise<string | null> {
  return Promise.resolve(null);
}

export function onNotificationTap(_listener: (url: string) => void): () => void {
  return () => {};
}
