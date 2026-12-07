import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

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
  const p = (a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(a0)} A${r},${r} 0 ${large} 1 ${p(a1)}`;
}

/**
 * 장르 도넛 (SCREENS 09) — 12시부터 시계 방향, 조각 사이는 카드 색 간격
 * (테두리 대신 굵은 카드 색 선을 위에 그어서, 다크에서 흰 선이 번쩍이지 않게).
 */
export function Donut({ slices, size = 140, thickness = 22, children, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const c = size / 2;
  const r = c - thickness / 2;
  const segs = slices
    .filter((s) => s.value > 0)
    .reduce<(DonutSlice & { a0: number; a1: number })[]>((acc, s) => {
      const a0 = acc.at(-1)?.a1 ?? 0;
      return [...acc, { ...s, a0, a1: a0 + (s.value / total) * TAU }];
    }, []);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {segs.length <= 1 ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={segs[0]?.color ?? colors.surface}
            strokeWidth={thickness}
            fill="none"
          />
        ) : (
          <>
            {segs.map((s) => (
              <Path
                key={s.key}
                d={arc(c, c, r, s.a0, s.a1)}
                stroke={s.color}
                strokeWidth={thickness}
                fill="none"
              />
            ))}
            {segs.map((s) => (
              <Path
                key={`gap-${s.key}`}
                d={`M${c + (r - thickness / 2 - 1) * Math.sin(s.a0)},${c - (r - thickness / 2 - 1) * Math.cos(s.a0)} L${c + (r + thickness / 2 + 1) * Math.sin(s.a0)},${c - (r + thickness / 2 + 1) * Math.cos(s.a0)}`}
                stroke={colors.card}
                strokeWidth={2}
              />
            ))}
          </>
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
