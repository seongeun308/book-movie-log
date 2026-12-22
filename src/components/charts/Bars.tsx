import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useDrawValue, useSeenFade } from '@/components/motion/useDrawValue';
import { useSeenOnce } from '@/components/motion/useSeenOnce';

import { Text } from '@/components/Text';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export type BarSegment = { key: string; value: number; color: string };
export type BarDatum = {
  key: string;
  label: string;
  segments: readonly BarSegment[];
  /** 막대 위 숫자 (연도별 합계). 없으면 안 씀 */
  topLabel?: string;
  /** 올해 강조 — 라벨을 굵게, 나머지 막대는 살짝 옅게 */
  highlight?: boolean;
  accessibilityLabel: string;
};

type Props = {
  data: readonly BarDatum[];
  height?: number;
  /** 누르면 (연도별 → 그해 연간) */
  onPress?: (key: string) => void;
  accessibilityHint?: string;
};

/**
 * 세로 막대 — 평점 분포 히스토그램, 연도별 쌓은 막대 (영화 아래 · 책 위).
 * 막대 끝 4px 둥글게, 쌓은 조각 사이 2px 카드 색 간격. 값이 0인 칸은 바닥 선만.
 * 처음 보일 때 바닥에서 한 번 자라 오르고, 기간·필터가 바뀌면 높이만 옮겨 감.
 */
export function Bars({ data, height = 140, onPress, accessibilityHint }: Props) {
  const { colors } = useTheme();
  const { ref, seen } = useSeenOnce();
  const fade = useSeenFade(seen);
  const max = Math.max(1, ...data.map((d) => d.segments.reduce((s, x) => s + x.value, 0)));
  const anyHighlight = data.some((d) => d.highlight);
  const many = data.length > 12;

  return (
    <Animated.View ref={ref} style={[styles.row, fade]}>
      {data.map((d) => {
        const sum = d.segments.reduce((s, x) => s + x.value, 0);
        const barH = (sum / max) * height;
        const visible = d.segments.filter((s) => s.value > 0);
        const body = (
          <>
            <View style={[styles.plot, { height: height + 18 }]}>
              {d.topLabel ? (
                <Text variant="small" color={d.highlight ? 'text' : 'textSecondary'}>
                  {d.topLabel}
                </Text>
              ) : null}
              <GrowBar
                play={seen}
                height={Math.max(barH, sum > 0 ? 3 : 0)}
                opacity={anyHighlight && !d.highlight ? 0.72 : 1}>
                {visible.map((s, i) => (
                  <View
                    key={s.key}
                    style={{
                      flex: s.value,
                      backgroundColor: s.color,
                      marginTop: i ? 2 : 0,
                      borderTopLeftRadius: i ? 0 : 4,
                      borderTopRightRadius: i ? 0 : 4,
                    }}
                  />
                ))}
              </GrowBar>
            </View>
            <View style={[styles.base, { backgroundColor: colors.border }]} />
            <Text
              variant="small"
              color={d.highlight ? 'text' : 'textSecondary'}
              numberOfLines={1}
              style={[styles.label, d.highlight && styles.bold]}>
              {/* 라벨이 없는 칸도 줄 높이를 지켜 막대 바닥이 한 줄에 맞게 — 보통 빈칸은 웹에서 접혀 높이가 0 */}
              {d.label || '\u00A0'}
            </Text>
          </>
        );
        return onPress ? (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityLabel={d.accessibilityLabel}
            accessibilityHint={accessibilityHint}
            onPress={() => onPress(d.key)}
            style={({ hovered, pressed }: WebPressState) => [
              styles.cell,
              many && styles.cellTight,
              (hovered || pressed) && { backgroundColor: colors.surface },
            ]}>
            {body}
          </Pressable>
        ) : (
          <View
            key={d.key}
            accessible
            accessibilityLabel={d.accessibilityLabel}
            style={[styles.cell, many && styles.cellTight]}>
            {body}
          </View>
        );
      })}
    </Animated.View>
  );
}

/** 막대 하나 — 처음 보일 때 바닥에서 자라고, 값이 바뀌면 새 높이로 옮김 */
function GrowBar({
  height,
  opacity,
  play,
  children,
}: {
  height: number;
  opacity: number;
  play: boolean;
  children: ReactNode;
}) {
  const h = useDrawValue(height, play, 0);
  const grow = useAnimatedStyle(() => ({ height: h.get() }));
  return <Animated.View style={[styles.bar, { opacity }, grow]}>{children}</Animated.View>;
}

/**
 * 가로 비율 막대 한 줄 — 같이 있는 장르(영화/책), 장르별 영화/책 비율.
 * 앞에 이름, 막대는 영화 · 책 두 조각(2px 간격), 끝에 개수.
 */
export function RatioBar({
  label,
  movie,
  book,
  scaleMax,
  onPress,
}: {
  label: string;
  movie: number;
  book: number;
  /** 막대 길이를 맞출 기준 (가장 많은 장르 합) — 없으면 줄마다 100% */
  scaleMax?: number;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const { ref, seen } = useSeenOnce();
  const fade = useSeenFade(seen);
  const total = movie + book;
  const fill = scaleMax ? total / scaleMax : 1;
  const f = useDrawValue(fill, seen, 0);
  const fillStyle = useAnimatedStyle(() => ({ flex: f.get() }));
  const restStyle = useAnimatedStyle(() => ({ flex: 1 - f.get() }));
  const a11y = `${label} · 영화 ${movie}편 · 책 ${book}권`;
  const content = (
    <>
      <Text variant="caption" numberOfLines={1} style={styles.ratioName}>
        {label}
      </Text>
      <Animated.View ref={ref} style={[styles.ratioTrack, fade]}>
        <Animated.View style={[styles.ratioFill, fillStyle]}>
          {movie > 0 ? <View style={{ flex: movie, backgroundColor: colors.movie }} /> : null}
          {movie > 0 && book > 0 ? <View style={{ width: 2 }} /> : null}
          {book > 0 ? <View style={{ flex: book, backgroundColor: colors.book }} /> : null}
        </Animated.View>
        <Animated.View style={restStyle} />
      </Animated.View>
      <Text variant="small" color="textSecondary" style={styles.ratioNum}>
        {movie} · {book}
      </Text>
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="이 장르의 기록 리스트로 가요"
      onPress={onPress}
      style={({ hovered, pressed }: WebPressState) => [
        styles.ratioRow,
        (hovered || pressed) && { backgroundColor: colors.surface },
      ]}>
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={a11y} style={styles.ratioRow}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxs },
  cell: { flex: 1, alignItems: 'center', borderRadius: 6, paddingHorizontal: 2, paddingTop: 2 },
  cellTight: { paddingHorizontal: 0 },
  plot: { width: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 2 },
  bar: {
    width: '72%',
    maxWidth: 40,
    overflow: 'hidden',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  base: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  label: { marginTop: spacing.xs, marginBottom: spacing.xxs },
  bold: { fontWeight: '700' },
  ratioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
    borderRadius: 6,
    paddingHorizontal: spacing.xxs,
  },
  ratioName: { width: 64 },
  ratioTrack: { flex: 1, flexDirection: 'row', height: 10 },
  ratioFill: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  ratioNum: { minWidth: 44, textAlign: 'right' },
});
