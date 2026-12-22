import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { SymbolView } from '@/components/Symbol';
import { favoriteLabel } from '@/domain/favorite';
import type { WebPressState } from '@/lib/responsive';
import { duration, easing, pickScale, spring } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius } from '@/theme/tokens';

type Props = {
  /** 작품 제목 — "○○ 찜하기 / 찜 풀기" 로 읽어 줌 */
  title: string;
  favorite: boolean;
  onPress: () => void;
  /** 작품을 저장하는 중 — 다시 누를 수 없음 */
  busy?: boolean;
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * 찜 하트 — 찜하면 채운 체리색, 아니면 외곽선. 누르는 자리는 hitSize.
 * 누를 때만 하트가 살짝 커졌다 돌아옴 (별점과 같은 반응, 동작 줄이기면 없음).
 */
export function HeartButton({ title, favorite, onPress, busy, disabled, size = 22, style }: Props) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [taps, setTaps] = useState(0);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (taps === 0 || reduced) return;
    scale.set(
      withSequence(
        withTiming(pickScale, { duration: duration.fast, easing: easing.out }),
        withSpring(1, spring.settle),
      ),
    );
  }, [taps, reduced, scale]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favoriteLabel(title, favorite)}
      accessibilityState={{ selected: favorite, busy: !!busy, disabled: !!(disabled || busy) }}
      disabled={disabled || busy}
      onPress={() => {
        setTaps((n) => n + 1);
        onPress();
      }}
      style={({ pressed, hovered }: WebPressState) => [
        styles.button,
        hovered && { backgroundColor: colors.surface },
        style,
        pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : (
        <Animated.View pointerEvents="none" style={pulse}>
          <Heart filled={favorite} color={favorite ? colors.danger : colors.text} size={size} />
        </Animated.View>
      )}
    </Pressable>
  );
}

/** 웹 · Android 의 Material 'favorite' 는 외곽선으로만 그려져 채운 하트를 직접 그림 */
const HEART =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

function Heart({ filled, color, size }: { filled: boolean; color: string; size: number }) {
  if (Platform.OS === 'ios') {
    return <SymbolView name={filled ? 'heart.fill' : 'heart'} tintColor={color} size={size} />;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={HEART}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  button: {
    width: hitSize,
    height: hitSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});
