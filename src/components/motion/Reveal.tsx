import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { duration, easing, enterOffset, stagger } from '@/theme/motion';

type Props = {
  children: ReactNode;
  /** 목록 안 순서. 0부터, stagger.max 이후는 같은 지연 */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/** 화면에 처음 붙을 때의 등장 애니메이션. 동작 줄이기면 위치 이동 없이 페이드만 */
export function revealEntering(index: number, reduced: boolean) {
  const delay = Math.min(index, stagger.max) * stagger.step;
  if (reduced) return FadeIn.duration(duration.fast).delay(delay);
  return FadeInDown.withInitialValues({ transform: [{ translateY: enterOffset }] })
    .duration(duration.base)
    .delay(delay)
    .easing(easing.out);
}

/** 카드·포스터·목록 항목이 차례로 올라오며 나타남 */
export function Reveal({ children, index = 0, style }: Props) {
  const reduced = useReducedMotion();
  return (
    <Animated.View entering={revealEntering(index, reduced)} style={style}>
      {children}
    </Animated.View>
  );
}
