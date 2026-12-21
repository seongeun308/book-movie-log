import { useEffect, useRef } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, spring } from '@/theme/motion';

export type IndicatorFrame = { x: number; width: number };

/**
 * 세그먼트·상단 메뉴의 선택 표시가 새 선택지로 미끄러져 옮겨 가는 배경.
 * - selectedKey 가 바뀌면 spring.settle 로 이동, 같은 선택지에서 자리만 바뀌면(창 크기) 바로 맞춤
 * - 선택지가 없으면(frame null) 사라지고, 다시 생기면 그 자리에서 나타남(미끄러지지 않음)
 * - 처음 그릴 때는 움직임 없이 그 자리에
 * - 동작 줄이기면 이동 없이 새 자리에서 페이드
 * 반환한 style 을 position:absolute 인 Animated.View 에 건다(top·bottom 은 호출부가).
 */
export function useSlidingIndicator(selectedKey: string | null, frame: IndicatorFrame | null) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const opacity = useSharedValue(0);
  const prev = useRef<{ key: string | null; shown: boolean; mounted: boolean }>({
    key: null,
    shown: false,
    mounted: false,
  });

  const fx = frame?.x;
  const fw = frame?.width;
  useEffect(() => {
    const p = prev.current;
    const fade = (to: number) => withTiming(to, { duration: duration.fast, easing: easing.out });

    if (fx === undefined || fw === undefined) {
      opacity.set(p.mounted ? fade(0) : 0);
      prev.current = { key: selectedKey, shown: false, mounted: true };
      return;
    }

    const moved = p.shown && p.key !== selectedKey;
    if (moved && !reduced) {
      x.set(withSpring(fx, spring.settle));
      width.set(withSpring(fw, spring.settle));
    } else {
      x.set(fx);
      width.set(fw);
    }
    if (!p.mounted) opacity.set(1);
    else if (!p.shown || (moved && reduced)) {
      // 새로 나타나거나(동작 줄이기에서) 자리를 옮김 — 그 자리에서 페이드
      opacity.set(0);
      opacity.set(fade(1));
    }
    prev.current = { key: selectedKey, shown: true, mounted: true };
  }, [selectedKey, fx, fw, reduced, x, width, opacity]);

  return useAnimatedStyle(() => ({
    opacity: opacity.get(),
    width: width.get(),
    transform: [{ translateX: x.get() }],
  }));
}
