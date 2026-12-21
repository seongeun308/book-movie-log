import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useDrawValue, useSeenFade } from '@/components/motion/useDrawValue';
import { useSeenOnce } from '@/components/motion/useSeenOnce';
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
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** 점들의 세로 위치(px)로 선 경로 — area 면 바닥까지 닫은 면 */
function linePath(xs: readonly number[], ys: readonly number[], base: number, area: boolean) {
  'worklet';
  let d = '';
  for (let i = 0; i < ys.length; i++) d += `${i ? ' L' : 'M'}${xs[i]},${ys[i]}`;
  if (area && ys.length > 1) d += ` L${xs[ys.length - 1]},${base} L${xs[0]},${base} Z`;
  return d;
}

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
 * 처음 보일 때 왼쪽에서 오른쪽으로 한 번 그려지고, 기간·필터가 바뀌면 점 높이만 옮겨 감.
 */
export function LineChart({ labels, series, selected, onSelect, describe, height = 180 }: Props) {
  const { colors } = useTheme();
  const { ref, seen } = useSeenOnce();
  const fade = useSeenFade(seen);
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
  const xs = labels.map((_, i) => x(i));
  // 폭을 잰 뒤에야 그리기 시작
  const play = seen && width > 0;
  const reveal = useDrawValue(1, play, 0);
  const revealStyle = useAnimatedStyle(() => ({ width: reveal.get() * width }));

  return (
    <Animated.View ref={ref} onLayout={onLayout} style={[{ height }, fade]}>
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
          </Svg>
          {/* 선은 왼쪽부터 드러나며 그려짐 — 눈금은 그대로 */}
          <Animated.View style={[styles.reveal, { height }, revealStyle]}>
            <Svg width={width} height={height}>
              {series.map((s) => (
                <SeriesPath
                  key={s.key}
                  xs={xs}
                  ys={s.values.map(y)}
                  base={y(0)}
                  color={s.color}
                  area={single && n > 1}
                  play={play}
                />
              ))}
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
          </Animated.View>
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
    </Animated.View>
  );
}

/** 선 하나(+ 옅은 면) — 점 높이를 따라 옮겨 감 */
function SeriesPath({
  xs,
  ys,
  base,
  color,
  area,
  play,
}: {
  xs: number[];
  ys: number[];
  base: number;
  color: string;
  area: boolean;
  play: boolean;
}) {
  const yv = useDrawValue(ys, play, ys);
  const lineProps = useAnimatedProps(() => ({ d: linePath(xs, yv.get(), base, false) }));
  const areaProps = useAnimatedProps(() => ({ d: linePath(xs, yv.get(), base, true) }));
  return (
    <G>
      {area ? <AnimatedPath animatedProps={areaProps} fill={color} fillOpacity={0.12} /> : null}
      <AnimatedPath
        animatedProps={lineProps}
        stroke={color}
        strokeWidth={2}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </G>
  );
}

const styles = StyleSheet.create({
  yLabel: { position: 'absolute', left: 0, textAlign: 'right' },
  xLabel: { position: 'absolute', width: 40, textAlign: 'center' },
  reveal: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  hitRow: { position: 'absolute', top: 0, flexDirection: 'row' },
});
