import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toIsoDate } from '@/domain/date';
import { planReadingReminders, planRecapNotification, readingBooksOf } from '@/domain/reminder';
import {
  cancelAllScheduled,
  configureNotifications,
  initialNotificationUrl,
  NOTIFICATIONS_SUPPORTED,
  onNotificationTap,
  replaceScheduled,
} from '@/lib/notifications';
import { useReminderPrefsQuery } from '@/queries/reminders';
import { useWorkListWhen } from '@/queries/workList';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));
const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/**
 * 18 알림 — 로그인한 동안 예약을 최신으로 유지 (iOS · Android, 루트에서 한 번).
 * 리스트가 바뀔 때(기록 변경 · 완료 · 진행률), 설정을 바꿀 때, 앱으로 돌아올 때 다시 계산해 바꿔 끼움.
 * 로그아웃하면 모두 지움.
 */
export function useReminderScheduler(userId: string | undefined) {
  const prefsQuery = useReminderPrefsQuery();
  const prefs = prefsQuery.data;
  const list = useWorkListWhen(NOTIFICATIONS_SUPPORTED && !!userId && !!prefs?.reading);
  // 앱으로 돌아올 때마다 오늘 · 지금 시각을 다시 (자정을 넘겼을 수도)
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!NOTIFICATIONS_SUPPORTED) return;
    configureNotifications();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!NOTIFICATIONS_SUPPORTED || !prefs) return;
    if (!userId) {
      void cancelAllScheduled().catch(() => undefined);
      return;
    }
    const today = toIsoDate(new Date());
    const minutes = nowMinutes();
    const recap = prefs.recap ? [planRecapNotification(today, minutes)] : [];
    void replaceScheduled('recap', recap).catch(() => undefined);
    if (!prefs.reading) {
      void replaceScheduled('reading', []).catch(() => undefined);
    } else if (list.data) {
      const books = readingBooksOf(list.data, toLocalDate);
      const plan = planReadingReminders(books, today, minutes, prefs.time);
      void replaceScheduled('reading', plan).catch(() => undefined);
    }
  }, [userId, prefs, list.data, tick]);
}

/** 알림을 누르면 그 화면으로 — 꺼진 앱을 알림으로 열었을 때도 (로그인한 동안만) */
export function useNotificationRouting(userId: string | undefined) {
  useEffect(() => {
    if (!NOTIFICATIONS_SUPPORTED || !userId) return;
    let alive = true;
    void initialNotificationUrl().then((url) => {
      if (alive && url) router.push(url as never);
    });
    const off = onNotificationTap((url) => router.push(url as never));
    return () => {
      alive = false;
      off();
    };
  }, [userId]);
}
