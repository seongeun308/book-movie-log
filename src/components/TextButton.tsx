import { Pressable, StyleSheet } from 'react-native';

import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { plainButton } from '@/theme/buttons';
import { fonts, hitSize, spacing } from '@/theme/tokens';

import { SymbolView } from './Symbol';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  /** 읽어 주는 이름이 글자와 다를 때 ("드라마 ✕" → "드라마 조건 지우기") */
  accessibilityLabel?: string;
  /** 켜고 끄는 옵션이면 넘김 — 켜지면 앞에 ✓ (자리는 늘 잡아 둬 옆 글자가 밀리지 않음) */
  checked?: boolean;
  /** 걸려 있는 조건처럼 지금 켜진 값 — 굵은 글자 */
  strong?: boolean;
  /** 주 버튼 옆의 동작 — 처음부터 진한 글자, 마우스를 올리면 옅어짐 */
  action?: boolean;
  disabled?: boolean;
};

/** 상자도 선도 없는 글자 버튼 — 마우스를 올리거나 누르면 진해짐 */
export function TextButton({
  label,
  onPress,
  accessibilityLabel,
  checked,
  strong,
  action,
  disabled,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityLabel={accessibilityLabel ?? label}
      aria-checked={checked}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.button,
        action && plainButton(hovered && !disabled),
      ]}>
      {({ hovered, pressed }: WebPressState) => {
        const on = strong || action || checked || hovered || pressed;
        return (
          <>
            {checked === undefined ? null : (
              <SymbolView
                name="checkmark"
                size={14}
                tintColor={checked ? colors.text : 'transparent'}
              />
            )}
            <Text
              variant="body"
              color={disabled ? 'textDisabled' : on ? 'text' : 'textSecondary'}
              style={strong && styles.strong}>
              {label}
            </Text>
          </>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: hitSize },
  strong: { fontFamily: fonts.sansBold },
});
