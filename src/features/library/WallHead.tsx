import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** 머리 아래에서 벽지로 녹아드는 높이, 그중 첫 줄과 겹치는 몫(거의 투명한 끝자락이라 글자를 가리지 않음) */
const FADE = 128;
const OVERLAP = 44;
/** 스크롤한 뒤 상단 메뉴 바로 아래 벽지가 옅어지는 높이 */
const TOP_FADE = 56;

/** 화면 바탕 → 투명. 곧은 직선 대신 양 끝을 완만하게 해 띠가 보이지 않게 */
const melt = (bg: string) =>
  `linear-gradient(to bottom, ${bg} 0%, ${bg}D9 25%, ${bg}80 50%, ${bg}26 75%, ${bg}00 100%)`;

/**
 * 서재 머리(제목 · 탭 · 필터) — 글자가 읽히게 화면 바탕 위에 두고, 아래쪽은 벽지로 서서히 이어짐.
 * 벽지가 없으면(bare) 다른 화면과 같은 바탕이라 그대로.
 */
export function WallHead({
  bare,
  style,
  outerStyle,
  children,
}: {
  bare: boolean;
  style?: StyleProp<ViewStyle>;
  /** 목록 안쪽 여백을 되돌리는 바깥 여백 */
  outerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const bg = bare ? colors.page : colors.background;
  return (
    <View style={[!bare && styles.overlap, outerStyle]}>
      <View style={[{ backgroundColor: bg }, style]}>{children}</View>
      {bare ? null : (
        <View pointerEvents="none" style={[styles.fade, { backgroundImage: melt(bg) }]} />
      )}
    </View>
  );
}

/** 머리가 스크롤로 사라진 뒤에도 상단 메뉴와 벽지가 선으로 갈리지 않게 — 벽지 바로 위, 작품 뒤에 깖 (웹) */
export function WallTopFade() {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={[styles.top, { backgroundImage: melt(colors.background) }]} />
  );
}

const styles = StyleSheet.create({
  overlap: { marginBottom: -OVERLAP },
  // 1px 겹침 — 소수점 자리에서 벽지가 가는 선으로 비치지 않게
  fade: { height: FADE, marginTop: -1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: TOP_FADE },
});
