import { useEffect, type ReactNode } from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, enterOffset, stagger } from '@/theme/motion';

type Props = {
  children: ReactNode;
  /** 목록 안 순서. 0부터, stagger.max 이후는 같은 지연 */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

const delayOf = (index: number) => Math.min(index, stagger.max) * stagger.step;

/**
 * 다른 Animated 요소의 entering 에 직접 걸 때. 동작 줄이기면 위치 이동 없이 페이드만.
 * 웹은 페이드만 — Reanimated 웹은 withInitialValues 로 만든 등장 애니메이션을 끝낸 뒤
 * 정리 타이머에서 요소를 position: absolute 로 고정해 버려(4.7) 레이아웃이 무너짐. 프리셋만 안전.
 * 위치까지 올라오게 하려면 <Reveal> 을 쓴다(레이아웃 애니메이션이 아니라 공유값이라 웹에서도 안전).
 */
export function revealEntering(index: number, reduced: boolean) {
  const delay = delayOf(index);
  if (reduced || Platform.OS === 'web')
    return FadeIn.duration(reduced ? duration.fast : duration.base)
      .delay(delay)
      .easing(easing.out);
  return FadeInDown.withInitialValues({ transform: [{ translateY: enterOffset }] })
    .duration(duration.base)
    .delay(delay)
    .easing(easing.out);
}

/**
 * 카드·포스터·목록 항목이 차례로 올라오며 나타남. 화면에 처음 붙을 때 한 번.
 * 동작 줄이기면 위치 이동 없이 페이드만.
 */
export function Reveal({ children, index = 0, style }: Props) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delayOf(index),
        withTiming(1, { duration: reduced ? duration.fast : duration.base, easing: easing.out }),
      ),
    );
    // 처음 붙을 때 한 번만 — 순서가 바뀌어도 다시 돌지 않게
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: reduced ? 0 : (1 - progress.get()) * enterOffset }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
