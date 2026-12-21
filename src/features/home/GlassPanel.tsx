import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { glass, radius } from '@/theme/tokens';

/**
 * 웹 홈 흐린 표지 판 — 뒤에 작품 표지를 크게 흐려 깔고, 그 위에 글자를 읽을 반투명 막만.
 * 표지가 없으면 color 로 칠한 면이 비침. edge 를 주면 가장자리에 음각을 둬 유리판처럼.
 */
export function GlassPanel({
  coverUri,
  color,
  veil,
  edge = false,
  fade = false,
  style,
  children,
}: {
  /** 글자 막 색 — 기본은 glass.veil. 더 하얗게 하려면 glass.veilWhite */
  veil?: string;
  /** 가장자리 음각(빛 · 그늘) — 리퀴드 글래스처럼 */
  edge?: boolean;
  /** 아래로 갈수록 투명하게 — 판 전체(표지 · 막 · 가장자리)가 바탕에 스며듦 */
  fade?: boolean;
  coverUri?: string | null;
  /** 표지가 없거나 불러오는 동안 비치는 색 */
  color: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { scheme } = useTheme();
  const g = glass[scheme];
  return (
    <View
      style={[
        styles.root,
        fade && ({ maskImage: g.fade, WebkitMaskImage: g.fade } as ViewStyle),
        style,
      ]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />
      {coverUri ? (
        <Image
          source={{ uri: coverUri }}
          style={styles.cover}
          contentFit="cover"
          blurRadius={36}
          cachePolicy="disk"
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.veil,
          { backgroundColor: veil ?? g.veil },
          edge && ({ boxShadow: g.bevel } as ViewStyle),
        ]}
      />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radius.card, overflow: 'hidden' },
  // 표지를 판보다 크게 깔아 흐린 가장자리가 안 보이게
  cover: { position: 'absolute', top: '-30%', left: '-30%', width: '160%', height: '160%' },
  veil: { borderRadius: radius.card },
  content: { flex: 1 },
});
