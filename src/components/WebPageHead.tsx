import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { SymbolView } from './Symbol';
import { Text } from './Text';

/**
 * 웹 페이지 머리 — "‹ 돌아갈 곳" + 큰 제목. 스택 헤더는 창 왼쪽 끝에 붙으므로
 * 넓은 웹에서는 헤더를 숨기고 본문 틀 안에 이 줄을 둠 (W8 설정과 같은 모양).
 */
export function WebPageHead({
  backLabel,
  fallback,
  title,
}: {
  backLabel: string;
  /** 주소로 바로 들어와 뒤로 갈 곳이 없을 때 */
  fallback: Href;
  title: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.head}>
      <Pressable
        accessibilityRole="link"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        style={({ hovered }: WebPressState) => [styles.back, { opacity: hovered ? 0.7 : 1 }]}>
        <SymbolView name="chevron.left" tintColor={colors.textSecondary} size={16} />
        <Text color="textSecondary" numberOfLines={1}>
          {backLabel}
        </Text>
      </Pressable>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.sm, marginBottom: spacing.lg },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  title: { fontSize: 28, lineHeight: 38 },
});
