import { useCallback } from 'react';
import type { GestureResponderEvent } from 'react-native';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { duration, pressScale, spring } from '@/theme/motion';

type Handler = ((e: GestureResponderEvent) => void) | null | undefined;

/**
 * 누를 때 살짝 줄어들고 놓으면 돌아오는 반응.
 * 동작 줄이기면 크기 대신 투명도만 바꾼다.
 * 반환한 onPressIn/onPressOut 을 Animated Pressable 에, style 을 같은 요소에 건다.
 * 요소의 투명도(비활성 0.45 등)는 opacity 로 넘긴다 — 반환 style 이 투명도를 함께 정하므로.
 */
export function usePressScale({
  onPressIn,
  onPressOut,
  opacity = 1,
  scaleTo = pressScale,
}: { onPressIn?: Handler; onPressOut?: Handler; opacity?: number; scaleTo?: number } = {}) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);

  const style = useAnimatedStyle(() =>
    reduced
      ? { opacity: opacity * (1 - pressed.get() * 0.25), transform: [{ scale: 1 }] }
      : { opacity, transform: [{ scale: 1 - pressed.get() * (1 - scaleTo) }] },
  );

  const handlePressIn = useCallback(
    (e: GestureResponderEvent) => {
      pressed.set(
        reduced ? withTiming(1, { duration: duration.fast }) : withSpring(1, spring.press),
      );
      onPressIn?.(e);
    },
    [pressed, reduced, onPressIn],
  );
  const handlePressOut = useCallback(
    (e: GestureResponderEvent) => {
      pressed.set(
        reduced ? withTiming(0, { duration: duration.fast }) : withSpring(0, spring.press),
      );
      onPressOut?.(e);
    },
    [pressed, reduced, onPressOut],
  );

  return { style, onPressIn: handlePressIn, onPressOut: handlePressOut };
}
