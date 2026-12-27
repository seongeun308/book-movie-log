import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { fonts, spacing, typography } from '@/theme/tokens';

type Tone = {
  /** 연도 글자 */
  ink: string;
  /** 보조 글자 */
  muted: string;
  /** 글자 그림자 색 "r,g,b" — 내 사진 벽지만 */
  shade?: string;
};

/**
 * 영상 자막처럼 글자 모양을 따라 붙는 그림자 — 또렷한 가는 윤곽 + 옅은 번짐.
 * 글자 밖에 그늘 덩어리가 보이지 않으면서 밝은 사진 위 흰 글자도 읽힘. 네이티브는 그림자를 한 겹만 그림.
 */
const subtitle = (rgb: string): TextStyle =>
  Platform.OS === 'web'
    ? ({
        textShadow: `0 0 1px rgba(${rgb},0.9), 0 0 2px rgba(${rgb},0.6), 0 1px 4px rgba(${rgb},0.5)`,
      } as TextStyle)
    : {
        textShadowColor: `rgba(${rgb},0.8)`,
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
      };

/** 벽에 바로 적은 보조 글자 — 판(상자) 없이 */
export function WallText({
  tone,
  children,
  style,
  numberOfLines,
}: {
  tone: Tone;
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        styles.text,
        style,
        { color: tone.muted },
        tone.shade ? [styles.onPhoto, subtitle(tone.shade)] : null,
      ]}>
      {children}
    </Text>
  );
}

/** 묶음 머리 — "2026년  12편". 연도는 굵은 고딕, 개수는 작은 글씨 (영화 벽 · 책장 공통) */
export function WallHeading({
  tone,
  label,
  count,
  back,
}: {
  tone: Tone;
  label: string;
  count: string;
  /** 벽색 "r,g,b" — 위에 붙어 액자 위를 지나갈 때 글자 윤곽을 벽색으로 둘러 읽히게 (웹) */
  back?: string;
}) {
  const rgb = tone.shade ?? back;
  const outline = rgb ? subtitle(rgb) : null;
  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={[typography.wallYear, { color: tone.ink }, outline]}>
        {label}
      </Text>
      <Text
        style={[
          typography.caption,
          { color: tone.muted },
          tone.shade ? styles.onPhoto : null,
          outline,
        ]}>
        {count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { ...typography.caption, alignSelf: 'flex-start' },
  // 사진 위 작은 글자는 획을 조금 굵게
  onPhoto: { fontFamily: fonts.sansMedium },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    alignSelf: 'flex-start',
  },
});
