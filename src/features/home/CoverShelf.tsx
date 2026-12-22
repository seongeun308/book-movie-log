import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { Cover, COVER_ASPECT } from '@/components/Cover';
import { Reveal } from '@/components/motion/Reveal';
import { Rail } from '@/components/Rail';
import { gridColumns } from '@/domain/layout';
import type { WorkListItem } from '@/domain/workList';
import type { WebPressState } from '@/lib/responsive';
import { radius, shadow, spacing } from '@/theme/tokens';

const GAP = spacing.xl;

/**
 * 웹 홈 표지 줄 — 상자 없이 표지만 그림자와 함께 놓고, 표지 밑 글은 caption 이 그림.
 * 폭에 들어가는 만큼 열을 정하고, 더 있으면 옆으로 넘김(Rail).
 */
export function CoverShelf({
  items,
  label,
  minCover,
  caption,
}: {
  items: WorkListItem[];
  label: string;
  /** 표지 최소 폭 — 이보다 좁아지면 열을 줄임 */
  minCover: number;
  caption: (item: WorkListItem) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, minCover, GAP);
  const coverWidth = width > 0 ? (width - GAP * (columns - 1)) / columns : minCover;

  return (
    <View onLayout={onLayout} style={styles.root}>
      {width > 0 ? (
        <Rail
          label={label}
          itemWidth={coverWidth}
          gap={GAP}
          coverHeight={coverWidth * COVER_ASPECT}
          spill={spacing.xl}>
          {items.map((it, i) => (
            <Reveal key={it.workId} index={i} style={[styles.item, { width: coverWidth }]}>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${it.title} 상세`}
                onPress={() => router.push({ pathname: '/work/[id]', params: { id: it.workId } })}
                style={({ hovered }: WebPressState) => [styles.cover, hovered && styles.lift]}>
                <Cover
                  uri={it.coverUrl}
                  cacheKey={it.coverCacheKey}
                  title={it.title}
                  type={it.type}
                  width={coverWidth}
                  fallbackColor={it.palette?.[0]}
                />
              </Pressable>
              {caption(it)}
            </Reveal>
          ))}
        </Rail>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%' },
  item: { gap: spacing.md },
  cover: {
    borderRadius: radius.cover,
    boxShadow: shadow.cover,
    transitionProperty: 'transform',
    transitionDuration: '160ms',
  } as ViewStyle,
  lift: { transform: [{ translateY: -4 }] },
});
