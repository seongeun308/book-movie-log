import { ActionSheetIOS, Platform } from 'react-native';
import { Alert } from '@/lib/alert';

const SHEET_DISMISS_MS = 400;

export type ActionOption = { label: string; destructive?: boolean; onPress: () => void };

/**
 * iOS 는 액션 시트, 그 밖은 알림 버튼.
 * waitForDismiss: 고른 뒤 다른 화면(사진 선택기 등)을 띄울 때만 — 시트가 다 닫힌 뒤 실행
 */
export function showActions(
  title: string,
  options: ActionOption[],
  { waitForDismiss = true }: { waitForDismiss?: boolean } = {},
) {
  if (Platform.OS === 'ios') {
    const labels = [...options.map((o) => o.label), '취소'];
    const destructive = options.findIndex((o) => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
      },
      // 시트가 닫히는 중에 다른 화면(사진 선택기)을 띄우면 iOS 가 무시함 → 닫힌 뒤 실행
      (i) => {
        const option = options[i];
        if (!option) return;
        if (waitForDismiss) setTimeout(option.onPress, SHEET_DISMISS_MS);
        else option.onPress();
      },
    );
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({
      text: o.label,
      style: o.destructive ? ('destructive' as const) : ('default' as const),
      onPress: o.onPress,
    })),
    { text: '취소', style: 'cancel' },
  ]);
}
