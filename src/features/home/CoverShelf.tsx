import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { Cover } from '@/components/Cover';
import { Reveal } from '@/components/motion/Reveal';
import { gridColumns } from '@/domain/layout';
import type { WorkListItem } from '@/domain/workList';
import type { WebPressState } from '@/lib/responsive';
import { radius, shadow, spacing } from '@/theme/tokens';

const GAP = spacing.xl;

/**
 * 웹 홈 표지 줄 — 상자 없이 표지만 그림자와 함께 놓음.
 * 표지 밑 글은 caption 이 그림. 폭에 들어가는 만큼 열을 정하고, rows 줄까지만 (나머지는 "전체 보기")
 */
export function CoverShelf({
  items,
  minCover,
  rows = 1,
  caption,
}: {
  items: WorkListItem[];
  /** 표지 최소 폭 — 이보다 좁아지면 열을 줄임 */
  minCover: number;
  rows?: number;
  caption: (item: WorkListItem, width: number) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, minCover, GAP);
  const coverWidth = width > 0 ? (width - GAP * (columns - 1)) / columns : minCover;
  const shown = items.slice(0, columns * rows);
  const lines: WorkListItem[][] = [];
  for (let i = 0; i < shown.length; i += columns) lines.push(shown.slice(i, i + columns));

  return (
    <View onLayout={onLayout} style={styles.root}>
      {width > 0
        ? lines.map((line, r) => (
            <View key={r} style={styles.shelf}>
              <View style={styles.covers}>
                {line.map((it, i) => (
                  <Reveal key={it.workId} index={r * columns + i}>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${it.title} 상세`}
                      onPress={() =>
                        router.push({ pathname: '/work/[id]', params: { id: it.workId } })
                      }
                      style={({ hovered }: WebPressState) => [
                        styles.cover,
                        { width: coverWidth },
                        hovered && styles.lift,
                      ]}>
                      <Cover
                        uri={it.coverUrl}
                        cacheKey={it.coverCacheKey}
                        title={it.title}
                        type={it.type}
                        width={coverWidth}
                        fallbackColor={it.palette?.[0]}
                      />
                    </Pressable>
                  </Reveal>
                ))}
              </View>
              <View style={styles.captions}>
                {line.map((it) => (
                  <View key={it.workId} style={{ width: coverWidth }}>
                    {caption(it, coverWidth)}
                  </View>
                ))}
              </View>
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xxl, width: '100%' },
  shelf: { gap: 0 },
  // 표지 높이가 달라도 바닥(선반)에 붙게
  covers: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP },
  cover: {
    borderRadius: radius.cover,
    boxShadow: shadow.cover,
    transitionProperty: 'transform',
    transitionDuration: '160ms',
  } as ViewStyle,
  lift: { transform: [{ translateY: -4 }] },
  captions: {
    flexDirection: 'row',
    gap: GAP,
    paddingTop: spacing.md,
  },
});
