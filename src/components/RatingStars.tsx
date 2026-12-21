import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Text as RNText,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { SymbolView } from '@/components/Symbol';
import { ratingFromPosition, starFills } from '@/domain/rating';
import { duration, easing, pickScale, spring } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  value: number | null;
  /** 없으면 읽기 전용 */
  onChange?: (v: number) => void;
  size?: number;
};

/**
 * 0.5 단위 별점 (06). 왼쪽 절반 탭 = 0.5점, 좌우로 끌어서도 조절.
 * 드래그 중에는 화면에만 반영하고, 손을 뗄 때 onChange 한 번.
 * 고른 점수가 걸친 별 하나만 살짝 커졌다 돌아옴 (사용자가 고를 때만 — 불러온 값엔 없음).
 */
export function RatingStars({ value, onChange, size = 28 }: Props) {
  const { colors } = useTheme();
  const width = useRef(0);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const shown = dragValue ?? value;
  const editable = !!onChange;
  // 반응할 별과 횟수 — n 이 바뀔 때마다 그 별이 한 번 반응
  const [pulse, setPulse] = useState({ star: -1, n: 0 });
  const bump = (v: number) => setPulse((p) => ({ star: Math.ceil(v) - 1, n: p.n + 1 }));

  const pick = (e: GestureResponderEvent) =>
    ratingFromPosition(e.nativeEvent.locationX, width.current);

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="평점"
      accessibilityValue={{ text: shown ? `${shown}점` : '평점 없음' }}
      accessibilityActions={editable ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => {
        const cur = value ?? 0;
        const next =
          e.nativeEvent.actionName === 'increment'
            ? Math.min(5, cur + 0.5)
            : e.nativeEvent.actionName === 'decrement'
              ? Math.max(0.5, cur - 0.5)
              : cur;
        if (next === cur) return;
        bump(next);
        onChange?.(next);
      }}
      onLayout={(e: LayoutChangeEvent) => (width.current = e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => editable}
      onMoveShouldSetResponder={() => editable}
      onResponderGrant={(e) => {
        const v = pick(e);
        bump(v);
        setDragValue(v);
      }}
      onResponderMove={(e) => {
        const v = pick(e);
        if (v === dragValue) return;
        bump(v);
        setDragValue(v);
      }}
      onResponderRelease={(e) => {
        const v = pick(e);
        if (dragValue !== null && v !== dragValue) bump(v);
        setDragValue(null);
        onChange?.(v);
      }}
      onResponderTerminate={() => setDragValue(null)}
      style={styles.row}>
      {starFills(shown).map((fill, i) => (
        <PulseStar key={i} pulse={pulse.star === i ? pulse.n : 0} size={size}>
          {Platform.OS === 'ios' ? (
            <SymbolView
              name={IOS_STAR[fill]}
              tintColor={fill === 0 ? colors.starEmpty : colors.star}
              size={size}
            />
          ) : (
            // Material 'star' 는 웹에서 외곽선으로 그려져서, 글자 별을 반만 잘라 겹침
            <GlyphStar fill={fill} size={size} on={colors.star} off={colors.starEmpty} />
          )}
        </PulseStar>
      ))}
    </View>
  );
}

/** pulse 가 0 이 아닌 새 값이 될 때마다 한 번: 빠르게 커지고 spring.settle 로 제자리. 동작 줄이기면 없음 */
function PulseStar({ pulse, size, children }: { pulse: number; size: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (pulse === 0 || reduced) return;
    scale.set(
      withSequence(
        withTiming(pickScale, { duration: duration.fast, easing: easing.out }),
        withSpring(1, spring.settle),
      ),
    );
  }, [pulse, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      {children}
    </Animated.View>
  );
}

const IOS_STAR = { 1: 'star.fill', 0.5: 'star.leadinghalf.filled', 0: 'star.fill' } as const;

function GlyphStar({
  fill,
  size,
  on,
  off,
}: {
  fill: 0 | 0.5 | 1;
  size: number;
  on: string;
  off: string;
}) {
  const glyph = {
    fontSize: size,
    lineHeight: size * 1.1,
    width: size,
    textAlign: 'center',
  } as const;
  return (
    <View style={{ width: size, height: size }}>
      <RNText style={[glyph, { color: off }]}>★</RNText>
      <View style={[StyleSheet.absoluteFill, { width: size * fill, overflow: 'hidden' }]}>
        <RNText style={[glyph, { color: on }]}>★</RNText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'flex-start' },
});
