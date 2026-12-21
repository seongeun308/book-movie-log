import { useCallback } from 'react';
import {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { spring, tilt } from '@/theme/motion';

type PointerLike = {
  currentTarget: unknown;
  nativeEvent: { clientX?: number; clientY?: number };
};

/**
 * 마우스 위치를 따라 아주 살짝 기우는 카드 (Parallax ticket) — 웹 미리보기용.
 * handlers 는 마우스를 받을 넓은 영역에, style 은 기울 요소에 건다. 최대 tilt.max 도.
 * 마우스가 나가면 제자리로. 동작 줄이기면 기울지 않음. 앱(터치)에서는 포인터 이동이 없어 그대로.
 */
export function useTilt() {
  const reduced = useReducedMotion();
  const nx = useSharedValue(0);
  const ny = useSharedValue(0);

  const onPointerMove = useCallback(
    (e: PointerLike) => {
      if (reduced) return;
      const el = e.currentTarget as { getBoundingClientRect?: () => DOMRect } | null;
      const rect = el?.getBoundingClientRect?.();
      const { clientX, clientY } = e.nativeEvent;
      if (!rect || clientX == null || clientY == null || !rect.width || !rect.height) return;
      // 가운데 0, 가장자리 ±1
      const x = ((clientX - rect.left) / rect.width) * 2 - 1;
      const y = ((clientY - rect.top) / rect.height) * 2 - 1;
      nx.set(withSpring(Math.max(-1, Math.min(1, x)), spring.settle));
      ny.set(withSpring(Math.max(-1, Math.min(1, y)), spring.settle));
    },
    [reduced, nx, ny],
  );

  const onPointerLeave = useCallback(() => {
    nx.set(withSpring(0, spring.settle));
    ny.set(withSpring(0, spring.settle));
  }, [nx, ny]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { perspective: tilt.perspective },
      // 마우스 쪽 가장자리가 내려앉듯 — 위로 가면 윗변이 멀어짐
      { rotateX: `${-ny.get() * tilt.max}deg` },
      { rotateY: `${nx.get() * tilt.max}deg` },
    ],
  }));

  return { handlers: { onPointerMove, onPointerLeave }, style };
}
