import { useEffect, useRef } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { duration, easing } from '@/theme/motion';

/**
 * 그래프 값 하나(막대 높이 · 호의 각도 · 점 위치 배열)를 그리며 따라가게.
 * - play 가 처음 true 가 될 때: from 에서 target 까지 한 번 그려지며 등장 (duration.slow, easing.out)
 * - 그 뒤 target 이 바뀌면: 지금 자리에서 새 값으로 부드럽게 옮김 (duration.slow, easing.inOut)
 * - 동작 줄이기: 움직이지 않고 바로 target
 * 배열은 길이가 같을 때만 옮기고, 길이가 바뀌면 바로 새 값.
 */
export function useDrawValue<T extends number | number[]>(
  target: T,
  play: boolean,
  from: T,
): SharedValue<T> {
  const reduced = useReducedMotion();
  const value = useSharedValue<T>(reduced ? target : from);
  const played = useRef(false);
  // 배열은 렌더마다 새로 만들어지므로 내용으로 비교
  const key = Array.isArray(target) ? target.join(',') : String(target);

  useEffect(() => {
    if (!play) return;
    const sameShape = !Array.isArray(target) || (value.get() as number[]).length === target.length;
    if (reduced || !sameShape) {
      value.set(target);
    } else {
      value.set(
        withTiming(target, {
          duration: duration.slow,
          easing: played.current ? easing.inOut : easing.out,
        }),
      );
    }
    played.current = true;
    // key 가 target 의 내용 — 배열이 새로 만들어져도 값이 같으면 다시 돌지 않게
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, play, reduced, value]);

  return value;
}

/**
 * 동작 줄이기일 때만 처음 보일 때 페이드 — 그려지는 움직임 대신.
 * 평소에는 그려지는 움직임이 등장이라 투명도는 그대로 1.
 */
export function useSeenFade(seen: boolean) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(reduced && !seen ? 0 : 1);
  useEffect(() => {
    if (reduced && seen)
      opacity.set(withTiming(1, { duration: duration.base, easing: easing.out }));
  }, [reduced, seen, opacity]);
  return useAnimatedStyle(() => ({ opacity: opacity.get() }));
}
