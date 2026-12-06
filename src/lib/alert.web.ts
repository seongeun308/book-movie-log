import type { AlertButton } from 'react-native';

import { showDialog, type DialogButton } from './webDialog';

/** 웹 Alert — RN Alert.alert / Alert.prompt 와 같은 모양으로 불러서 앱 안 대화상자로 띄움 */
function toButtons(buttons: AlertButton[] | undefined): DialogButton[] {
  if (!buttons?.length) return [{ text: '확인' }];
  return buttons.map((b) => ({
    text: b.text ?? '확인',
    style: b.style,
    onPress: b.onPress as DialogButton['onPress'],
  }));
}

export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    showDialog({ title, message, buttons: toButtons(buttons) });
  },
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
