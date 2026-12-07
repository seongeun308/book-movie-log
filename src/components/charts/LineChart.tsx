import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

export type LineSeries = { key: string; color: string; values: readonly number[] };

type Props = {
  labels: readonly string[];
  series: readonly LineSeries[];
  /** 고른 점 (기본은 마지막 = 이번 달) */
  selected: number;
  onSelect: (index: number) => void;
  /** 점마다 읽어 줄 글자 — "11월 · 영화 4편 · 책 2권" */
  describe: (index: number) => string;
  height?: number;
};

const PAD = { top: 12, right: 12, bottom: 24, left: 28 };

/** 깔끔한 눈금 최댓값 + 2~3개 칸 */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const step = max <= 4 ? 1 : max <= 10 ? Math.ceil(max / 2) : Math.ceil(max / 3 / 5) * 5;
  const top = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = 0; v <= top; v += step) out.push(v);
  return out;
}

/**
 * 기록 추이 꺾은선 (SCREENS 09 장르 시각화 규칙) — 범위 전체는 선 두 개, 하나면 선 + 옅은 면.
 * 2px 선, 고른 점만 8px 원(카드 색 테두리). 가로 눈금은 2~3개만 옅게.
 * 점 영역마다 투명 버튼을 깔아 누르기 쉽게 하고 스크린 리더가 점마다 읽게 함.
 */
export function LineChart({ labels, series, selected, onSelect, describe, height = 180 }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const n = labels.length;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceTicks(max);
  const top = ticks.at(-1) ?? 1;
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n <= 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const y = (v: number) => PAD.top + plotH - (plotH * v) / top;
  // 날짜별(최대 31칸)은 라벨을 건너뜀 — 처음 · 끝 · 그 사이 몇 개
  const labelEvery = n <= 12 ? 1 : Math.ceil(n / 6);
  const single = series.length === 1;
  const cellW = n <= 1 ? plotW : plotW / (n - 1);

  return (
    <View onLayout={onLayout} style={{ height }}>
      {width > 0 && n > 0 ? (
        <>
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <Line
                key={t}
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={colors.border}
                strokeWidth={1}
              />
            ))}
            {series.map((s) => {
              const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
              return (
                <G key={s.key}>
                  {single && n > 1 ? (
                    <Path
                      d={`${d} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`}
                      fill={s.color}
                      fillOpacity={0.12}
                    />
                  ) : null}
                  <Path
                    d={d}
                    stroke={s.color}
                    strokeWidth={2}
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </G>
              );
            })}
            {selected >= 0 && selected < n ? (
              <>
                <Line
                  x1={x(selected)}
                  x2={x(selected)}
                  y1={PAD.top}
                  y2={PAD.top + plotH}
                  stroke={colors.borderStrong}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                {series.map((s) => (
                  <Circle
                    key={s.key}
                    cx={x(selected)}
                    cy={y(s.values[selected] ?? 0)}
                    r={5}
                    fill={s.color}
                    stroke={colors.card}
                    strokeWidth={2}
                  />
                ))}
              </>
            ) : null}
          </Svg>
          {ticks.map((t) => (
            <Text
              key={t}
              variant="small"
              color="textSecondary"
              style={[styles.yLabel, { top: y(t) - 7, width: PAD.left - 6 }]}>
              {t}
            </Text>
          ))}
          {labels.map((l, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <Text
                key={l}
                variant="small"
                color={i === selected ? 'text' : 'textSecondary'}
                style={[styles.xLabel, { left: x(i) - 20, top: height - PAD.bottom + 6 }]}>
                {l}
              </Text>
            ) : null,
          )}
          <View style={[styles.hitRow, { left: x(0) - cellW / 2, height }]}>
            {labels.map((l, i) => (
              <Pressable
                key={l}
                accessibilityRole="button"
                accessibilityLabel={describe(i)}
                accessibilityState={{ selected: i === selected }}
                onPress={() => onSelect(i)}
                style={{ width: cellW, height }}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  yLabel: { position: 'absolute', left: 0, textAlign: 'right' },
  xLabel: { position: 'absolute', width: 40, textAlign: 'center' },
  hitRow: { position: 'absolute', top: 0, flexDirection: 'row' },
});
