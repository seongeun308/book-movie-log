import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import type { QuoteTheme } from '@/domain/quote';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  text: string;
  theme: QuoteTheme;
  /** 아래 줄: "p. 123 · 2회차 · 2026.12.06" 같은 보조 정보 */
  footer?: string | null;
  memo?: string | null;
  /** 격자(2열)·가로 넘김 카드는 compact — 글자 작게, 줄 수 제한 */
  compact?: boolean;
  /** 리스트형은 문장을 크게 */
  large?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
  /** 오른쪽 위에 더보기 버튼을 얹을 때 첫 줄이 가리지 않게 (웹 W15) */
  menuSpace?: boolean;
};

/** 문장 카드 (04 · 04-2 · 13 미리보기 · 20) — 세리프 본문 */
export function QuoteCard({
  text,
  theme,
  footer,
  memo,
  compact,
  large,
  onPress,
  accessibilityHint,
  menuSpace,
}: Props) {
  const c = quoteThemeColors[theme];
  const size = compact ? 14 : large ? 19 : 16;
  const body = (
    <View
      style={[
        styles.card,
        compact && styles.compact,
        { backgroundColor: c.background, borderColor: c.border },
      ]}>
      <RNText
        numberOfLines={compact ? 6 : undefined}
        style={{
          fontFamily: c.bold ? fonts.serifBold : fonts.serif,
          fontSize: size,
          lineHeight: Math.round(size * 1.7),
          color: c.text,
          marginRight: menuSpace ? 24 : 0,
        }}>
        {text}
      </RNText>
      {memo && !compact ? (
        <RNText style={[styles.memo, { color: c.sub, borderLeftColor: c.sub }]}>{memo}</RNText>
      ) : null}
      {footer ? (
        <RNText numberOfLines={1} style={[styles.footer, { color: c.sub }]}>
          {footer}
        </RNText>
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  compact: {
    padding: spacing.md,
    gap: spacing.sm,
    minHeight: 140,
    justifyContent: 'space-between',
  },
  memo: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    borderLeftWidth: 2,
    paddingLeft: spacing.sm,
  },
  footer: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16 },
});
