import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * 한 번만 보여 주는 안내 — 기기에만 저장 (AsyncStorage · 웹 localStorage).
 * 읽기·쓰기가 실패하면(사생활 보호 모드 등) 안내를 다시 보여 주는 쪽으로.
 */
export type NoticeId = 'export-copyright';

const PREFIX = 'notice-seen:';

export async function isNoticeSeen(id: NoticeId): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PREFIX + id)) === '1';
  } catch {
    return false;
  }
}

export async function markNoticeSeen(id: NoticeId): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + id, '1');
  } catch {
    // 다음에 한 번 더 보일 뿐이라 무시
  }
}
