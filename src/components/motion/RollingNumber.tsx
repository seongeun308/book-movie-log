import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/Text';
import { duration, easing, rollStep } from '@/theme/motion';
import { typography, type Palette, type TypographyVariant } from '@/theme/tokens';

type Props = {
  /** 이미 꾸민 글자 ("1,284" · "★ 4.2" · "–") — 숫자 자리만 굴러가고 나머지는 그대로 */
  value: string;
  variant?: TypographyVariant;
  color?: keyof Palette;
  /** fontSize·lineHeight 를 바꿀 때. lineHeight 가 굴러가는 칸 높이가 됨 */
  style?: StyleProp<TextStyle>;
  /** 숫자 뒤 단위 ("편" · "권") — 같은 기준선에 둠 */
  suffix?: ReactNode;
  /** 스크린 리더가 읽을 글자. 기본은 value (굴러가는 중간값이 아니라 최종값) */
  accessibilityLabel?: string;
};

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const tabular = { fontVariant: ['tabular-nums'] } as const;

/**
 * 숫자가 자리마다 굴러가며 바뀜 (Odometer). 처음 붙을 때는 0에서 굴러와 자리를 잡고(duration.stage),
 * 값이 바뀌면 그 자리만 짧게(duration.slow) 굴러 새 값으로. 자리 폭이 같게 tabular-nums.
 * 동작 줄이기면 굴리지 않고 바로 최종값.
 */
export function RollingNumber({
  value,
  variant = 'title',
  color = 'text',
  style,
  suffix,
  accessibilityLabel,
}: Props) {
  const flat = StyleSheet.flatten([typography[variant], style]);
  const lineHeight = flat?.lineHeight ?? Math.round((flat?.fontSize ?? 15) * 1.4);
  const chars = [...value];

  return (
    <View style={styles.row}>
      {/* 읽기용 — 화면에는 안 보이고 스크린 리더만 최종값을 읽음 */}
      <Text style={styles.srOnly}>{accessibilityLabel ?? value}</Text>
      <View
        style={styles.row}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {chars.map((ch, i) => {
          // 오른쪽부터 센 자리로 key — 자릿수가 늘어도 일의 자리는 같은 칸이 이어서 굴러감
          const key = chars.length - i;
          const d = DIGITS.indexOf(ch as (typeof DIGITS)[number]);
          return d >= 0 ? (
            <DigitColumn
              key={key}
              digit={d}
              order={i}
              lineHeight={lineHeight}
              variant={variant}
              color={color}
              style={style}
            />
          ) : (
            <Text
              key={key}
              variant={variant}
              color={color}
              style={[style, tabular, { lineHeight }]}>
              {ch}
            </Text>
          );
        })}
      </View>
      {suffix}
    </View>
  );
}

function DigitColumn({
  digit,
  order,
  lineHeight,
  variant,
  color,
  style,
}: {
  digit: number;
  order: number;
  lineHeight: number;
  variant: TypographyVariant;
  color: keyof Palette;
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const pos = useSharedValue(reduced ? digit : 0);
  const mounted = useRef(false);

  useEffect(() => {
    if (reduced) {
      pos.set(digit);
    } else if (!mounted.current) {
      pos.set(
        withDelay(
          order * rollStep,
          withTiming(digit, { duration: duration.stage, easing: easing.out }),
        ),
      );
    } else {
      pos.set(withTiming(digit, { duration: duration.slow, easing: easing.out }));
    }
    mounted.current = true;
  }, [digit, order, reduced, pos]);

  const strip = useAnimatedStyle(() => ({
    transform: [{ translateY: -pos.get() * lineHeight }],
  }));

  return (
    <View style={[styles.column, { height: lineHeight }]}>
      <Animated.View style={strip}>
        {DIGITS.map((n) => (
          <Text key={n} variant={variant} color={color} style={[style, tabular, { lineHeight }]}>
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline' },
  column: { overflow: 'hidden' },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    overflow: 'hidden',
    opacity: 0,
  },
});
