import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePinchGesture } from 'react-native-gesture-handler';

import {
  cellWidth,
  WALL_COLUMNS_MOBILE,
  wallCountLabel,
  zoomColumns,
  type WallRow,
  type WallSort,
} from '@/domain/posterWall';
import type { WorkListItem } from '@/domain/workList';
import { showActions } from '@/lib/actionSheet';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_WALL_DECOR, FRAME_BORDER, type WallDecor, wallPhoto } from '@/domain/decor';
import type { BandMetrics } from '@/domain/wallLayout';
import { wallPalette, wallLabel } from '@/theme/decor';
import { fonts, spacing } from '@/theme/tokens';

import { WallBackdrop } from '../WallBackdrop';
import { WallHead } from '../WallHead';
import { useWall } from './useWall';
import { WallRowView } from './WallRowView';

const FADE = 72;

type Props = {
  items: readonly WorkListItem[];
  sort: WallSort;
  showPlanned: boolean;
  /** 벽 폭 (화면 폭 - 좌우 여백) */
  width: number;
  header: ReactElement;
  /** 정렬·'볼 예정'이 바뀌면 처음 18편부터 */
  resetKey: string;
  /** 21 서재 꾸미기 — 벽지 · 액자 · 배치 · 큰 액자 */
  decor?: WallDecor;
};

const openWork = (it: WorkListItem) =>
  router.push({ pathname: '/work/[id]', params: { id: it.workId } });

const changeStatus = (it: WorkListItem) =>
  router.push({
    pathname: '/sheets/status',
    params: {
      workId: it.workId,
      type: it.type,
      title: it.title,
      mode: 'change',
      recordId: it.latestRecordId,
    },
  });

/**
 * 10 영화 서재 · 포스터 벽 (iOS) — 액자 포스터 3열(정렬 그리드 또는 살롱), 줄마다 위쪽 조명.
 * 큰 액자를 켜면 평점 4.5 이상은 2×2 칸.
 * 두 손가락으로 벌리면 2열(크게), 오므리면 4열(작게). 18편씩 이어 붙이는 무한 스크롤,
 * 더 있으면 아래 가장자리를 벽 색으로 흐리게, 끝에 "48편 중 N편".
 * 포스터 탭 → 상세, 길게 누르기 → 상태 바꾸기 · 상세 보기.
 */
export function PosterWall({
  items,
  sort,
  showPlanned,
  width,
  header,
  resetKey,
  decor = DEFAULT_WALL_DECOR,
}: Props) {
  const { scheme } = useTheme();
  const { wallpaper, frame, layout, bigFrames } = decor;
  const wall = wallPalette(wallpaper, frame, scheme);
  const border = FRAME_BORDER[frame];
  const [columns, setColumns] = useState(WALL_COLUMNS_MOBILE);
  const gap = columns >= 4 ? spacing.md : spacing.lg;
  const metrics = useMemo<BandMetrics>(
    () => ({ cell: cellWidth(width, columns, gap), gap, border, layout }),
    [width, columns, gap, border, layout],
  );
  const { rows, shown, total, done, more, reset } = useWall(
    items,
    sort,
    showPlanned,
    columns,
    bigFrames,
  );

  // 정렬·'볼 예정'을 바꾸면 처음 18편부터
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    reset();
  }

  // 핀치 줌 — 손을 뗄 때 한 단계씩 (열 수만 바꾸므로 스크롤과 겹치지 않음)
  const pinch = usePinchGesture({
    runOnJS: true,
    onDeactivate: (e) => setColumns((c) => zoomColumns(c, e.scale)),
  });

  const actions = useCallback((it: WorkListItem) => {
    showActions(
      it.title,
      [
        { label: '상태 바꾸기', onPress: () => changeStatus(it) },
        { label: '상세 보기', onPress: () => openWork(it) },
      ],
      { waitForDismiss: true },
    );
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: WallRow<WorkListItem> }) => (
      <WallRowView
        row={item}
        metrics={metrics}
        wall={wall}
        onPress={openWork}
        onLongPress={actions}
      />
    ),
    [metrics, wall, actions],
  );

  const footer =
    total > 0 ? (
      <Text style={[styles.count, wallLabel(wall)]}>{wallCountLabel(shown, total)}</Text>
    ) : null;

  return (
    <GestureDetector gesture={pinch}>
      <View collapsable={false} style={[styles.root, { backgroundColor: wall.wall }]}>
        <WallBackdrop backdrop={wall.backdrop} photo={wallPhoto(decor)} />
        <FlashList
          key={`${resetKey}:${columns}:${layout}:${bigFrames}`}
          data={rows}
          keyExtractor={(r) => r.key}
          getItemType={(r) => r.kind}
          renderItem={renderItem}
          ListHeaderComponent={
            <WallHead bare={wallpaper === 'none'} outerStyle={styles.headOuter} style={styles.head}>
              {header}
            </WallHead>
          }
          ListFooterComponent={footer}
          onEndReached={more}
          onEndReachedThreshold={0.6}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
          style={styles.list}
        />
        {!done ? (
          <View
            pointerEvents="none"
            style={[
              styles.fade,
              {
                backgroundImage: `linear-gradient(to bottom, ${wall.wall}00 0%, ${wall.wall} 100%)`,
              },
            ]}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { backgroundColor: 'transparent' },
  headOuter: { marginHorizontal: -spacing.lg },
  head: { paddingHorizontal: spacing.lg },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  count: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    alignSelf: 'center',
    marginVertical: spacing.lg,
  },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
});
