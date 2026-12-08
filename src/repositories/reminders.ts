import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseReminderPrefs, type ReminderPrefs } from '@/domain/reminder';

/**
 * 18 설정 '알림' — 읽는 중인 책 리마인드 · 연말 리캡. 알림 권한이 기기마다라 기기에만 저장
 * (profiles.settings 로 동기화하지 않음). 읽기가 실패하면 기본값(모두 끔).
 */
const KEY = 'reminder-prefs';

export async function fetchReminderPrefs(): Promise<ReminderPrefs> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return parseReminderPrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return parseReminderPrefs(null);
  }
}

export async function saveReminderPrefs(next: ReminderPrefs): Promise<ReminderPrefs> {
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
