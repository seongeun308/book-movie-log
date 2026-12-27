import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { usePressScale } from '@/components/motion/usePressScale';

import { SymbolView } from '@/components/Symbol';
import { showActions } from '@/lib/actionSheet';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type MenuOption<T> = { value: T; label: string };

type Props<T> = {
  /** 버튼 글자 ("전체 회차", "최신 등록순") */
  label: string;
  /** 접근성·메뉴 제목 ("회차", "정렬") */
  title: string;
  options: readonly MenuOption<T>[];
  value: T;
  onChange: (v: T) => void;
};

/** 04-1 · 04-2 · 19 · 20 의 회차·정렬 버튼 — 누르면 메뉴(iOS 액션 시트), 고른 항목에 ✓ */
export function MenuButton<T>({ label, title, options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const press = usePressScale();
  const open = () =>
    showActions(
      title,
      options.map((o) => ({
        label: o.value === value ? `✓ ${o.label}` : o.label,
        onPress: () => onChange(o.value),
      })),
      { waitForDismiss: false },
    );
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${label}. 바꾸기`}
      onPress={open}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={6}
      style={[styles.button, outlineButton(colors), press.style]}>
      <Text variant="caption">{label}</Text>
      <SymbolView name="chevron.down" tintColor={colors.textSecondary} size={10} />
    </AnimatedPressable>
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
});
