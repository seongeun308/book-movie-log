import { Link } from 'expo-router';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/Text';

/**
 * 01 · W9 로그인 아래 약관 안내 — 이용약관 · 개인정보 처리방침은 로그인 없이 열리는 공개 화면.
 * 링크는 expo-router Link (웹은 <a href>, 앱은 스택 push).
 */
export function LegalConsentNote({ style }: { style?: StyleProp<TextStyle> }) {
  return (
    <Text variant="caption" color="textSecondary" style={style}>
      계속하면{' '}
      <Link href="/terms" style={styles.link}>
        이용약관
      </Link>
      과{' '}
      <Link href="/privacy" style={styles.link}>
        개인정보 처리방침
      </Link>
      에 동의하게 됩니다.
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
});
