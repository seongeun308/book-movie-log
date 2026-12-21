import { useEffect } from 'react';
import { type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as radii } from '@/theme/tokens';

type Props = {
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** 한 번 밝아졌다 어두워지는 데 걸리는 시간 — 눈에 띄지 않게 느리게 */
const PULSE = duration.stage * 2;

/**
 * 불러오는 동안 실제 자리와 같은 모양으로 비워 두는 회색 칸. 은은하게 숨 쉬듯 밝기가 바뀌고,
 * 동작 줄이기면 멈춘 채로. 스크린 리더에는 안 읽힘(감싸는 쪽이 "불러오는 중"을 알림).
 */
export function Skeleton({ width = '100%', height, radius = radii.button, style }: Props) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduced) return;
    pulse.set(withRepeat(withTiming(0.55, { duration: PULSE, easing: easing.inOut }), -1, true));
  }, [reduced, pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View
      aria-hidden
      style={[
        { width, height, borderRadius: radius, backgroundColor: colors.surface },
        animated,
        style,
      ]}
    />
  );
}
