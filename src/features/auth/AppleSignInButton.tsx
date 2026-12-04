import * as AppleAuthentication from 'expo-apple-authentication';
import { StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius } from '@/theme/tokens';

/** Apple 공식 버튼 (HIG) — 다크에서는 흰 버튼 */
export function AppleSignInButton({ onPress }: { onPress: () => void }) {
  const { scheme } = useTheme();
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        scheme === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={radius.button}
      style={styles.button}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({ button: { height: hitSize + 6, width: '100%' } });
