import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, enterOffset, stageOffset, stagger } from '@/theme/motion';

type Props = {
  children: ReactNode;
  /** 목록 안 순서. 0부터, stagger.max 이후는 같은 지연 */
  index?: number;
  /** 히어로·랜딩 장면 연출 — duration.stage 동안 stageOffset 만큼 올라옴 */
  stage?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 화면에 처음 붙을 때의 등장 애니메이션(레이아웃 애니메이션용). 동작 줄이기면 위치 이동 없이 페이드만 */
export function revealEntering(index: number, reduced: boolean) {
  const delay = Math.min(index, stagger.max) * stagger.step;
  if (reduced) return FadeIn.duration(duration.fast).delay(delay);
  return FadeInDown.withInitialValues({ transform: [{ translateY: enterOffset }] })
    .duration(duration.base)
    .delay(delay)
    .easing(easing.out);
}

/**
 * 카드·포스터·목록 항목이 차례로 올라오며 나타남. 동작 줄이기면 위치 이동 없이 페이드만.
 * entering 레이아웃 애니메이션 대신 shared value 로 함 — 웹에서 entering 은 키프레임을 1초 뒤 지우는데
 * 탭이 백그라운드라 시작(rAF)이 그보다 늦어지면 요소가 숨김 상태로 남고,
 * 원근 변환(perspective) 안에서는 자리를 잘못 잼.
 */
export function Reveal({ children, index = 0, stage = false, style }: Props) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    const delay = Math.min(index, stagger.max) * stagger.step;
    const ms = reduced ? duration.fast : stage ? duration.stage : duration.base;
    p.set(withDelay(delay, withTiming(1, { duration: ms, easing: easing.out })));
    // 처음 붙을 때 한 번만 — 순서가 바뀌어도 다시 연출하지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const offset = stage ? stageOffset : enterOffset;
  const animated = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: reduced ? 0 : (1 - p.get()) * offset }],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
