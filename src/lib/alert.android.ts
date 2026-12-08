import { Alert as RNAlert, type AlertButton } from 'react-native';

import { showDialog, type DialogButton } from './webDialog';

/**
 * Android Alert — alert 는 RN 그대로.
 * RN Alert.prompt 는 iOS 전용이라 Android 는 아무것도 뜨지 않음 →
 * 웹과 같은 대화상자 상태(webDialog)로 열고 WebDialogHost.android.tsx 가 그림.
 */
function toButtons(buttons: AlertButton[] | undefined): DialogButton[] {
  if (!buttons?.length) return [{ text: '확인' }];
  return buttons.map((b) => ({
    text: b.text ?? '확인',
    style: b.style,
    onPress: b.onPress as DialogButton['onPress'],
  }));
}

export const Alert = {
  alert: RNAlert.alert,
  prompt(
    title: string,
    message?: string,
    callbackOrButtons?: ((text: string) => void) | AlertButton[],
    _type?: string,
    defaultValue?: string,
  ) {
    const buttons =
      typeof callbackOrButtons === 'function'
        ? [
            { text: '취소', style: 'cancel' as const },
            { text: '확인', onPress: (v?: string) => callbackOrButtons(v ?? '') },
          ]
        : toButtons(callbackOrButtons);
    showDialog({ title, message, buttons, input: { defaultValue: defaultValue ?? '' } });
  },
};
