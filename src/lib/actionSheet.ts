import { ActionSheetIOS, Platform } from 'react-native';
import { Alert } from '@/lib/alert';

import { showDialog } from './webDialog';

const SHEET_DISMISS_MS = 400;

export type ActionOption = { label: string; destructive?: boolean; onPress: () => void };

/**
 * iOS 는 액션 시트. Android 는 시스템 Alert 가 버튼을 3개까지만 보여 줘서
 * 앱 안 목록 대화상자(WebDialogHost.android)로, 웹은 알림 대화상자(alert.web)로.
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
  if (Platform.OS === 'android') {
    showDialog({
      title,
      list: true,
      buttons: [
        ...options.map((o) => ({
          text: o.label,
          style: o.destructive ? ('destructive' as const) : ('default' as const),
          onPress: () => o.onPress(),
        })),
        { text: '취소', style: 'cancel' },
      ],
    });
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
