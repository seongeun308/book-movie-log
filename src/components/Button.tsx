import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { usePressScale } from '@/components/motion/usePressScale';

import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'children' | 'style'> & {
  style?: StyleProp<ViewStyle>;
  label: string;
  variant?: Variant;
  loading?: boolean;
  fullWidth?: boolean;
};

export function Button({
  label,
  variant = 'primary',
  loading,
  fullWidth,
  disabled,
  style,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  const press = usePressScale({ onPressIn, onPressOut, opacity: isDisabled ? 0.45 : 1 });
  const bg = {
    primary: colors.primary,
    secondary: colors.card,
    ghost: 'transparent',
    danger: colors.danger,
  }[variant];
  const fg = (
    { primary: 'onPrimary', secondary: 'text', ghost: 'text', danger: 'onDanger' } as const
  )[variant];

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.base,
        { backgroundColor: bg },
        variant === 'secondary' && outlineButton(colors),
        fullWidth && styles.full,
        style,
        press.style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={colors[fg]} />
      ) : (
        <Text variant="bodyMedium" color={fg}>
          {label}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: hitSize + 4,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { alignSelf: 'stretch' },
});
