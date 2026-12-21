import { useEffect, type ComponentProps } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, enterOffset, stagger } from '@/theme/motion';

type Props = ComponentProps<typeof Animated.View> & {
  /** 등장 차례 — 없으면 처음부터 제자리(연출 없음). stagger.max 이후는 같은 지연 */
  order?: number;
};

/**
 * 서재 칸의 등장 — Reveal 과 같은 토큰(아래 enterOffset 에서 duration.base · easing.out, stagger)이지만
 * 레이아웃 애니메이션(entering) 대신 shared value 로 움직임.
 * 이유: Reanimated 4.7 웹은 맞춤 entering(withInitialValues · Keyframe)이 끝난 뒤 요소를
 * position: absolute 로 고정해, 흐름 배치(책장 줄 · 더미 줄)가 무너짐.
 * 동작 줄이기면 위치 이동 없이 페이드만.
 */
export function EnterView({ order, style, ...rest }: Props) {
  const reduced = useReducedMotion();
  // 처음 값만 씀 — 연출 안 하는 칸은 1(제자리)에서 시작해 아무것도 돌지 않음
  const progress = useSharedValue(order === undefined ? 1 : 0);
  const animate = order !== undefined;
  const delay = Math.min(order ?? 0, stagger.max) * stagger.step;

  useEffect(() => {
    if (!animate) return;
    progress.set(
      withDelay(
        delay,
        withTiming(1, {
          duration: reduced ? duration.fast : duration.base,
          easing: easing.out,
        }),
      ),
    );
    // 붙을 때 한 번만 — 차례(order)가 나중에 바뀌어도 다시 돌지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [{ translateY: reduced ? 0 : (1 - p) * enterOffset }],
    };
  });

  return <Animated.View {...rest} style={[style, animated]} />;
}
