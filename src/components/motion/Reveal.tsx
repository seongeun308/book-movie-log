import { useEffect, type ComponentProps } from 'react';
import { Platform } from 'react-native';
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

type Props = ComponentProps<typeof Animated.View> & {
  /** 목록 안 순서. 0부터, stagger.max 이후는 같은 지연 */
  index?: number;
  /**
   * false 면 처음부터 제자리(연출 없음). 붙은 뒤 바꿔도 다시 돌지 않는다 —
   * 가상화 목록에서 처음 묶음만 연출하고 다시 붙는 칸은 그대로 둘 때(서재 useFirstReveal).
   */
  animate?: boolean;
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
 * 동작 줄이기면 위치 이동 없이 페이드만. 나머지 props(exiting, accessibilityRole 등)는 Animated.View 로 넘김.
 */
export function Reveal({ index = 0, animate = true, style, ...rest }: Props) {
  const reduced = useReducedMotion();
  // 처음 값만 씀 — 연출 안 하는 칸은 1(제자리)에서 시작해 아무것도 돌지 않음
  const progress = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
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

  return <Animated.View {...rest} style={[style, animated]} />;
}
