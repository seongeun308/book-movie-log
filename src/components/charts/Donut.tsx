import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useDrawValue, useSeenFade } from '@/components/motion/useDrawValue';
import { useSeenOnce } from '@/components/motion/useSeenOnce';
import { useTheme } from '@/theme/ThemeProvider';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type DonutSlice = { key: string; value: number; color: string };

type Props = {
  slices: readonly DonutSlice[];
  size?: number;
  thickness?: number;
  /** 가운데 — 총 편수/권수 */
  children?: ReactNode;
  accessibilityLabel: string;
};

const TAU = Math.PI * 2;

function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  'worklet';
  // 한 바퀴 전체는 시작 = 끝이라 그려지지 않으므로 아주 조금 덜 돔
  const end = Math.min(a1, a0 + TAU - 0.0001);
  const p = (a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  const large = end - a0 > Math.PI ? 1 : 0;
  return `M${p(a0)} A${r},${r} 0 ${large} 1 ${p(end)}`;
}

/**
 * 장르 도넛 (SCREENS 09) — 12시부터 시계 방향, 조각 사이는 카드 색 간격
 * (테두리 대신 굵은 카드 색 선을 위에 그어서, 다크에서 흰 선이 번쩍이지 않게).
 * 처음 보일 때 12시부터 한 바퀴 그려지고, 값이 바뀌면 조각 경계만 새 자리로 옮겨 감.
 */
export function Donut({ slices, size = 140, thickness = 22, children, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const { ref, seen } = useSeenOnce();
  const fade = useSeenFade(seen);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const c = size / 2;
  const r = c - thickness / 2;
  const segs = slices
    .filter((s) => s.value > 0)
    .reduce<(DonutSlice & { a0: number; a1: number })[]>((acc, s) => {
      const a0 = acc.at(-1)?.a1 ?? 0;
      return [...acc, { ...s, a0, a1: a0 + (s.value / total) * TAU }];
    }, []);
  // 처음부터 있던 조각은 12시에서 그려지고, 나중에 생긴 조각은 제자리에서 벌어짐
  const [initialKeys] = useState(() => new Set(segs.map((s) => s.key)));

  return (
    <Animated.View
      ref={ref}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, fade]}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={colors.surface} strokeWidth={thickness} fill="none" />
        {segs.map((s) => (
          <Slice
            key={s.key}
            c={c}
            r={r}
            thickness={thickness}
            color={s.color}
            gapColor={colors.card}
            gap={segs.length > 1}
            a0={s.a0}
            a1={s.a1}
            from={initialKeys.has(s.key) ? 0 : s.a0}
            play={seen}
          />
        ))}
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** 조각 하나 — 호 + 시작 경계의 카드 색 틈 */
function Slice({
  c,
  r,
  thickness,
  color,
  gapColor,
  gap,
  a0,
  a1,
  from,
  play,
}: {
  c: number;
  r: number;
  thickness: number;
  color: string;
  gapColor: string;
  gap: boolean;
  a0: number;
  a1: number;
  from: number;
  play: boolean;
}) {
  const s0 = useDrawValue(a0, play, from);
  const s1 = useDrawValue(a1, play, from);
  const arcProps = useAnimatedProps(() => ({ d: arc(c, c, r, s0.get(), s1.get()) }));
  const gapProps = useAnimatedProps(() => {
    const a = s0.get();
    const r0 = r - thickness / 2 - 1;
    const r1 = r + thickness / 2 + 1;
    return {
      d: `M${c + r0 * Math.sin(a)},${c - r0 * Math.cos(a)} L${c + r1 * Math.sin(a)},${c - r1 * Math.cos(a)}`,
    };
  });
  return (
    <G>
      <AnimatedPath animatedProps={arcProps} stroke={color} strokeWidth={thickness} fill="none" />
      {gap ? <AnimatedPath animatedProps={gapProps} stroke={gapColor} strokeWidth={2} /> : null}
    </G>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
