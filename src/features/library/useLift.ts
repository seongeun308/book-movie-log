import { useEffect, useState } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { isWeb } from '@/lib/responsive';
import { duration, easing, hoverLift, spring } from '@/theme/motion';

/**
 * 서재 작품(액자 · 책등 · 더미)이 위로 떠오르는 움직임.
 * - hover · 키보드 포커스(웹): hoverLift 만큼, 빠르게 (그림자는 그대로 두고 이동만)
 * - lifted(고른 책등): liftBy 만큼 spring.object — 책을 손가락으로 빼는 무게감, 내려놓을 때도 같은 spring
 * 둘 중 큰 쪽만큼 뜸. 처음 붙을 때는 이미 그 자리 — 가상화로 다시 붙어도 다시 움직이지 않음.
 * 동작 줄이기면 hover 로는 뜨지 않고, lifted 는 Reanimated 가 기기 설정대로 바로 그 자리에 둠.
 * 반환한 handlers 를 Pressable 에, style 을 감싼 Animated.View 에 건다.
 */
export function useLift({
  lifted = false,
  liftBy = 0,
}: { lifted?: boolean; liftBy?: number } = {}) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const hover = useSharedValue(0);
  const lift = useSharedValue(lifted ? liftBy : 0);
  const up = (hovered || focused) && !reduced;

  useEffect(() => {
    hover.set(
      withTiming(up ? hoverLift : 0, {
        duration: duration.fast,
        easing: up ? easing.out : easing.inOut,
      }),
    );
  }, [hover, up]);

  useEffect(() => {
    lift.set(withSpring(lifted ? liftBy : 0, spring.object));
  }, [lift, lifted, liftBy]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(hover.get(), lift.get()) }],
  }));

  const handlers = isWeb
    ? {
        onHoverIn: () => setHovered(true),
        onHoverOut: () => setHovered(false),
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
      }
    : {};

  return { style, handlers };
}
