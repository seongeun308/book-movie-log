import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { CONTENT_MAX_WIDTH } from '@/lib/responsive';
import { spacing } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /** 본문 최대 폭 — 기본 1120, 설정·직접 등록 960, 리뷰 모아보기 880 (SCREENS W8·W14·W20) */
  maxWidth?: 1120 | 960 | 880 | number;
  /** 좌우 여백을 없앨 때 (안에서 직접 여백을 주는 화면) */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** 웹 본문 틀 — 최대 폭으로 가운데 정렬. 좁은 화면에서는 폭 전체를 씀 */
export function PageContainer({ children, maxWidth = CONTENT_MAX_WIDTH, flush, style }: Props) {
  return (
    <View style={[styles.base, { maxWidth }, !flush && styles.padded, style]}>{children}</View>
  );
}

/** 화면 폭 전체 띠 (배너·서재 벽처럼 분위기를 주는 줄). 안쪽 내용은 PageContainer 로 다시 가운데 정렬 */
export function FullBleed({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.bleed, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: { width: '100%', alignSelf: 'center' },
  padded: { paddingHorizontal: spacing.xl },
  bleed: { width: '100%', alignSelf: 'stretch' },
});
