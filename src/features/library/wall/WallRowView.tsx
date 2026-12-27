import { memo, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import type { WallRow } from '@/domain/posterWall';
import { placeWallBand, type BandMetrics, type PlacedFrame } from '@/domain/wallLayout';
import type { WorkListItem } from '@/domain/workList';
import { rgbOf, type WallPalette } from '@/theme/decor';
import { spacing } from '@/theme/tokens';

import { WallHeading } from '../WallText';
import { PosterFrame } from './PosterFrame';

type Props = {
  row: WallRow<WorkListItem>;
  /** 칸 폭 · 간격 · 액자 테두리 · 배치(정렬 그리드 / 살롱) */
  metrics: BandMetrics;
  wall: WallPalette;
  onPress: (item: WorkListItem) => void;
  onLongPress?: (item: WorkListItem) => void;
  /** W4 — 요약 카드를 연 작품 */
  selectedId?: string | null;
  /** W4 — 고른 액자 옆 요약 카드 (띠 위에 겹쳐 그림). 고른 액자 위치를 받아 자리를 정함 */
  overlay?: (frame: PlacedFrame<WorkListItem>) => ReactNode;
  /** 처음 묶음 등장 시작 차례 — 액자마다 하나씩 늘려 차례로 (없으면 연출 없음) */
  enterOrder?: number;
};

/**
 * 포스터 벽 한 행 — 연도 글자 또는 액자 띠(조명이 위에서 비춤).
 * 띠 안 액자 위치는 domain/wallLayout placeWallBand — 정렬 그리드는 칸에 꽉 차게,
 * 살롱은 크기 · 높이가 섞이게, 큰 액자는 2×2 칸.
 */
export const WallRowView = memo(function WallRowView({
  row,
  metrics,
  wall,
  onPress,
  onLongPress,
  selectedId,
  overlay,
  enterOrder,
}: Props) {
  const placed = useMemo(
    () => (row.kind === 'cells' ? placeWallBand(row, metrics) : null),
    [row, metrics],
  );

  if (row.kind === 'head') {
    return (
      <View style={styles.headRow}>
        <WallHeading
          tone={wall}
          label={row.label}
          count={`${row.count.toLocaleString()}편`}
          // 웹은 이 줄이 위에 붙어 액자 위로 지나가므로 윤곽을 벽색으로 — 벽 위에서는 안 보임
          back={Platform.OS === 'web' ? rgbOf(wall.wall) : undefined}
        />
      </View>
    );
  }

  if (!placed) return null;
  const pick = selectedId ? placed.frames.find((f) => f.item.workId === selectedId) : undefined;
  return (
    <View style={[styles.frames, { paddingBottom: Math.max(spacing.xl, metrics.gap) }]}>
      <View style={{ height: placed.height }}>
        {placed.frames.map((f, i) => (
          <View key={f.item.workId} style={[styles.slot, { left: f.x, top: f.y }]}>
            <PosterFrame
              item={f.item}
              size={f.size}
              wall={wall}
              onPress={onPress}
              onLongPress={onLongPress}
              selected={selectedId === f.item.workId}
              enterOrder={enterOrder === undefined ? undefined : enterOrder + i}
            />
          </View>
        ))}
      </View>
      {pick && overlay ? overlay(pick) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  headRow: { paddingTop: spacing.lg, paddingBottom: spacing.xl },
  // 조명이 액자 위로 번질 자리
  frames: { paddingTop: spacing.lg },
  slot: { position: 'absolute' },
});
