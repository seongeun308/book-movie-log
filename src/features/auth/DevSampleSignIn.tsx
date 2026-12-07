import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/Text';
import { Alert } from '@/lib/alert';
import type { WebPressState } from '@/lib/responsive';
import { useDevSampleSignIn } from '@/queries/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * 개발 모드 + 로컬 Supabase 에서만 — 소셜 로그인 없이 샘플 계정(npm run db:sample)으로 들어감.
 * 01 로그인(iOS)·W9(웹) 공용. 보여 줄지는 isDevSampleSignInAvailable 로 화면에서 판단.
 */
export function DevSampleSignIn() {
  const { colors } = useTheme();
  const signIn = useDevSampleSignIn();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={signIn.isPending}
      onPress={() =>
        signIn.mutate(undefined, {
          onError: (error) => Alert.alert('샘플 계정으로 들어가지 못했어요', error.message),
        })
      }
      style={({ pressed, hovered }: WebPressState) => [
        styles.button,
        { borderColor: colors.borderStrong },
        (hovered || pressed) && { backgroundColor: colors.surface },
      ]}>
      <Text variant="bodyMedium">
        {signIn.isPending ? '들어가는 중…' : '샘플 계정으로 들어가기'}
      </Text>
      <Text variant="caption" color="textSecondary">
        개발용 · 로컬 Supabase 에서만 보여요
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.button,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
