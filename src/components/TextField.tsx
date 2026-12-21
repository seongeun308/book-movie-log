import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Props = TextInputProps & { label: string; required?: boolean };

/** 라벨 + 입력창. 테두리는 정보 전달 선이라 borderStrong (3:1) */
export function TextField({ label, required, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <Text variant="caption" color="textSecondary">
        {label}
        {required ? (
          <Text variant="caption" color="danger">
            {' '}
            *
          </Text>
        ) : null}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textDisabled}
        style={[
          styles.input,
          { color: colors.text, borderColor: colors.borderStrong, backgroundColor: colors.card },
          style,
        ]}
        // 작품 정보를 적는 칸 — 브라우저 자동완성 목록이 끼어들지 않게(필요하면 덮어씀)
        autoComplete="off"
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs, flex: 1 },
  input: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 16,
  },
});
