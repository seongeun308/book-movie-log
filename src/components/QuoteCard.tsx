import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { QuoteTheme } from '@/domain/quote';
import { duration, easing, hoverLift } from '@/theme/motion';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { fonts, radius, spacing, typography } from '@/theme/tokens';

type Props = {
  text: string;
  theme: QuoteTheme;
  /** 아래 줄: "p. 123 · 2회차 · 2026.12.06" 같은 보조 정보 */
  footer?: string | null;
  memo?: string | null;
  /** 격자(2열)·가로 넘김 카드는 compact — 글자 작게, 줄 수 제한 */
  compact?: boolean;
  /** compact 카드가 한 줄을 다 쓸 만큼 넓을 때 안쪽 여백을 넉넉히 (MY 웹) */
  roomy?: boolean;
  /** 리스트형은 문장을 크게 */
  large?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
  /** 오른쪽 위에 더보기 버튼을 얹을 때 첫 줄이 가리지 않게 (웹 W15) */
  menuSpace?: boolean;
  /** 카드 위에 얹는 버튼(더보기) — 카드 버튼 밖에 두되 hover 때 카드와 함께 떠오름 */
  accessory?: ReactNode;
};

/** 문장 카드 (04 · 04-2 · 13 미리보기 · 20) — 세리프 본문. 누를 수 있으면 웹 hover 때 살짝 떠오름 */
export function QuoteCard({
  text,
  theme,
  footer,
  memo,
  compact,
  roomy,
  large,
  onPress,
  accessibilityHint,
  menuSpace,
  accessory,
}: Props) {
  const c = quoteThemeColors[theme];
  const reduced = useReducedMotion();
  const lift = useSharedValue(0);
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() }] }));
  const hover = (on: boolean) => {
    if (reduced) return;
    lift.set(
      withTiming(on ? hoverLift : 0, {
        duration: duration.fast,
        easing: on ? easing.out : easing.in,
      }),
    );
  };
  const size = compact ? 14 : large ? 19 : 16;
  const body = (
    <View
      style={[
        styles.card,
        compact && styles.compact,
        roomy && styles.roomy,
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
  // hover 는 카드와 얹은 버튼을 함께 감싼 쪽에서 — 더보기에 올려도 카드가 내려앉지 않게
  return (
    <Animated.View
      style={liftStyle}
      onPointerEnter={() => hover(true)}
      onPointerLeave={() => hover(false)}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        {body}
      </Pressable>
      {accessory}
    </Animated.View>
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
  roomy: { padding: spacing.xl, gap: spacing.lg },
  memo: {
    ...typography.caption,
    borderLeftWidth: 2,
    paddingLeft: spacing.sm,
  },
  footer: typography.caption,
});
