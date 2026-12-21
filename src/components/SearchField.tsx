import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { SymbolView } from './Symbol';

/** 화면 안 검색 칸 (웹 W14 · W15) — 돋보기 · 입력 · 지우기 */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  width,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  width?: number;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.box, { backgroundColor: colors.surface }, width ? { width } : styles.flex]}>
      <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={16} />
      <TextInput
        autoComplete="off"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textDisabled}
        accessibilityLabel={placeholder}
        enterKeyHint="search"
        style={[styles.input, { color: colors.text }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="검색어 지우기"
          hitSlop={8}
          onPress={() => onChangeText('')}>
          <SymbolView name="xmark.circle.fill" tintColor={colors.textSecondary} size={16} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    minWidth: 200,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.sans,
    fontSize: 15,
    outlineStyle: 'none',
  } as object,
});
