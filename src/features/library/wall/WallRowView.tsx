import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { FrameSize, WallRow } from '@/domain/posterWall';
import type { WorkListItem } from '@/domain/workList';
import type { WallPalette } from '@/theme/decor';
import { fonts, spacing } from '@/theme/tokens';

import { PosterFrame } from './PosterFrame';

type Props = {
  row: WallRow<WorkListItem>;
  size: FrameSize;
  gap: number;
  wall: WallPalette;
  onPress: (item: WorkListItem) => void;
  onLongPress?: (item: WorkListItem) => void;
  /** W4 — 요약 카드를 연 작품 */
  selectedId?: string | null;
  /** W4 — 고른 액자 옆 요약 카드 (줄 위에 겹쳐 그림) */
  overlay?: ReactNode;
};

/** 포스터 벽 한 줄 — 연도 명패 또는 액자 한 줄 (조명이 위에서 비춤) */
export const WallRowView = memo(function WallRowView({
  row,
  size,
  gap,
  wall,
  onPress,
  onLongPress,
  selectedId,
  overlay,
}: Props) {
  if (row.kind === 'head') {
    return (
      <View style={styles.plaqueRow}>
        <View style={[styles.plaque, { backgroundColor: wall.plaque }]}>
          <Text allowFontScaling={false} style={[styles.plaqueText, { color: wall.onPlaque }]}>
            {row.label}
          </Text>
        </View>
        <Text style={[styles.plaqueCount, { color: wall.muted }]}>
          {row.count.toLocaleString()}편
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.frames, { gap, paddingBottom: Math.max(spacing.xl, gap) }]}>
      {row.items.map((it) => (
        <PosterFrame
          key={it.workId}
          item={it}
          size={size}
          wall={wall}
          onPress={onPress}
          onLongPress={onLongPress}
          selected={selectedId === it.workId}
        />
      ))}
      {overlay}
    </View>
  );
});

const styles = StyleSheet.create({
  plaqueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  plaque: { paddingHorizontal: spacing.md, paddingVertical: 3, borderRadius: 2 },
  plaqueText: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 18, letterSpacing: 1 },
  plaqueCount: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  // 조명이 액자 위로 번질 자리
  frames: { flexDirection: 'row', paddingTop: spacing.lg },
});
