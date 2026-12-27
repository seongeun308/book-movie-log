import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { spacing, typography } from '@/theme/tokens';

type Tone = {
  /** 연도 글자 */
  ink: string;
  /** 보조 글자 */
  muted: string;
  /** 글자 뒤 그늘 색 "r,g,b" — 내 사진 벽지만 */
  shade?: string;
};

/** 그늘이 글자 밖으로 번지는 폭 · 높이 */
const SPREAD_X = 48;
const SPREAD_Y = 20;

/**
 * 벽에 바로 적은 글자 — 판(상자) 없이. 내 사진 위에서는 글자 둘레에만 가장자리가 없는 그늘을 깔아
 * 사진 밝기와 상관없이 읽히게 함(흰 사진 위 흰 글자도 가운데는 4.5 이상).
 */
export function WallText({
  tone,
  children,
  style,
  textStyle,
  numberOfLines,
}: {
  tone: Tone;
  children: ReactNode;
  /** 놓는 자리 (정렬 · 바깥 여백) */
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <View style={[styles.box, style]}>
      {tone.shade ? <Shade rgb={tone.shade} /> : null}
      <Text
        numberOfLines={numberOfLines}
        style={[typography.caption, textStyle, { color: tone.muted }]}>
        {children}
      </Text>
    </View>
  );
}

/** 묶음 머리 — "2026년  12편". 연도는 명조, 개수는 작은 고딕 (영화 벽 · 책장 공통) */
export function WallHeading({
  tone,
  label,
  count,
  back,
}: {
  tone: Tone;
  label: string;
  count: string;
  /** 글자 뒤 번지는 색 "r,g,b" — 위에 붙어 액자 위를 지나갈 때 읽히게 (웹) */
  back?: string;
}) {
  const rgb = tone.shade ?? back;
  return (
    <View style={styles.heading}>
      {rgb ? <Shade rgb={rgb} strong={!tone.shade} /> : null}
      <Text accessibilityRole="header" style={[typography.wallYear, { color: tone.ink }]}>
        {label}
      </Text>
      <Text style={[typography.caption, { color: tone.muted }]}>{count}</Text>
    </View>
  );
}

function Shade({ rgb, strong = false }: { rgb: string; strong?: boolean }) {
  const a = strong ? 0.92 : 0.6;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.shade,
        {
          backgroundImage: `radial-gradient(ellipse closest-side, rgba(${rgb},${a}) 0%, rgba(${rgb},${a}) 60%, rgba(${rgb},0) 100%)`,
        } as ViewStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'flex-start' },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    alignSelf: 'flex-start',
  },
  shade: {
    position: 'absolute',
    left: -SPREAD_X,
    right: -SPREAD_X,
    top: -SPREAD_Y,
    bottom: -SPREAD_Y,
  },
});
