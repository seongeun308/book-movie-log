import { Pressable, StyleSheet } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton, plainButton } from '@/theme/buttons';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

/** 필터 버튼 (웹 W17 · W2 아래 목록) — 적용한 조건 수를 함께 표시 */
export function FilterButton({
  count,
  onPress,
  plain,
}: {
  count: number;
  onPress: () => void;
  /** 선 · 바탕 없이 글자와 아이콘만 — 적용한 조건이 있으면 굵게 */
  plain?: boolean;
}) {
  const { colors } = useTheme();
  if (plain) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={count ? `필터, ${count}개 적용됨` : '필터'}
        onPress={onPress}
        style={({ hovered }: WebPressState) => [styles.plain, plainButton(hovered)]}>
        <SymbolView name="line.3.horizontal.decrease" tintColor={colors.text} size={16} />
        <Text variant="body" style={count > 0 && styles.bold}>
          필터{count ? ` ${count}` : ''}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count ? `필터, ${count}개 적용됨` : '필터'}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.button,
        outlineButton(colors, hovered),
        count > 0 && {
          backgroundColor: colors.primary,
          borderColor: colors.primary,
          opacity: hovered ? 0.85 : 1,
        },
      ]}>
      <SymbolView
        name="line.3.horizontal.decrease"
        tintColor={count ? colors.onPrimary : colors.text}
        size={16}
      />
      <Text variant="caption" color={count ? 'onPrimary' : 'text'}>
        필터{count ? ` ${count}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  plain: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: hitSize },
  bold: { fontFamily: fonts.sansBold },
});
