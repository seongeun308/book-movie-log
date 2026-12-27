import { Pressable, StyleSheet, View, type TextStyle } from 'react-native';

import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, numeric, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Option<T extends string> = { value: T; label: string; count?: number };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
  /** 무엇을 고르는 줄인지 ("보기", "기간", "종류") */
  label: string;
  /** 화면이 바뀌는 전환이면 밑줄 — 기간 · 종류처럼 같은 화면 안의 값이면 글자만 */
  underline?: boolean;
};

/**
 * 상자 없는 전환 — 고른 것만 굵은 글자(상단 메뉴와 같은 방식).
 * 굵어질 때 옆 글자가 밀리지 않게, 굵은 글자 폭으로 자리를 미리 잡아 둠.
 */
export function TextTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  underline = false,
}: Props<T>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[
        styles.row,
        underline && [styles.underlineRow, { borderBottomColor: colors.border }],
      ]}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.count === undefined ? o.label : `${o.label} ${o.count}개`}
            aria-selected={selected}
            onPress={() => onChange(o.value)}
            style={[
              styles.item,
              underline && [
                styles.underlineItem,
                { borderBottomColor: selected ? colors.text : 'transparent' },
              ],
            ]}>
            {({ hovered }: WebPressState) => (
              <>
                <View>
                  <Text variant="body" aria-hidden style={[styles.bold, styles.sizer]}>
                    {o.label}
                  </Text>
                  <Text
                    variant="body"
                    color={selected || underline || hovered ? 'text' : 'textSecondary'}
                    style={[styles.face, selected && styles.bold]}>
                    {o.label}
                  </Text>
                </View>
                {o.count === undefined ? null : (
                  <Text variant="caption" color="textSecondary" style={numeric}>
                    {o.count.toLocaleString()}
                  </Text>
                )}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
  underlineRow: { borderBottomWidth: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: hitSize },
  // 밑줄이 줄 전체의 얇은 선 위에 겹침
  underlineItem: { borderBottomWidth: 2, marginBottom: -1 },
  bold: { fontFamily: fonts.sansBold },
  sizer: { opacity: 0 },
  // 보통 굵기가 굵은 글자보다 아주 조금 넓은 말("이번 달")이 두 줄로 꺾이지 않게
  face: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    whiteSpace: 'nowrap',
  } as TextStyle,
});
