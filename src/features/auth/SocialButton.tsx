import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

type Brand = 'kakao' | 'google' | 'apple';

type Props = {
  brand: Brand;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
};

const LABEL: Record<Brand, string> = {
  kakao: '카카오로 계속하기',
  google: 'Google로 계속하기',
  apple: 'Apple로 계속하기',
};

/**
 * 소셜 로그인 버튼 — 브랜드 가이드 색을 테마와 상관없이 고정.
 * 카카오: #FEE500 바탕 + 85% 검정 글자, Google: 흰 바탕 + 회색 테두리,
 * Apple(웹 OAuth 전용 — iOS 는 AppleSignInButton 공식 버튼): 검정 바탕 + 흰 글자.
 * TODO(M8): 공식 로고 에셋(카카오 말풍선·Google G) 추가
 */
export function SocialButton({ brand, onPress, loading, disabled }: Props) {
  const { colors } = useTheme();
  const isKakao = brand === 'kakao';
  const fg = isKakao ? 'rgba(0,0,0,0.85)' : brand === 'apple' ? '#FFFFFF' : '#1F1F1F';
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={LABEL[brand]}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isKakao
          ? { backgroundColor: '#FEE500' }
          : brand === 'apple'
            ? { backgroundColor: '#000000', borderWidth: 1, borderColor: colors.borderStrong }
            : { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.borderStrong },
        { opacity: isDisabled && !loading ? 0.45 : pressed ? 0.75 : 1 },
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.label, { color: fg }]}>{LABEL[brand]}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: hitSize + 6,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  label: { fontFamily: fonts.sansMedium, fontSize: 16 },
});
