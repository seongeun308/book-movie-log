import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { SyncBadge } from '@/components/SyncStatus';
import { Text } from '@/components/Text';
import { genreName } from '@/domain/genre';
import { statusLabel } from '@/domain/status';
import { RECORD_STATUSES, type RecordStatus } from '@/domain/types';
import { rowDateLabel, rowMeta, type WorkListItem } from '@/domain/workList';
import type { RecordSearchKind } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const KIND_LABEL: Record<RecordSearchKind, string> = {
  title: '제목',
  review: '리뷰',
  quote: '문장',
};

type RowProps = {
  item: WorkListItem;
  /** 내 기록 검색에서 리뷰·문장으로 찾았을 때 "리뷰에서 찾음" */
  matched?: RecordSearchKind[];
  onPress: (item: WorkListItem) => void;
  onQuickStatus: (item: WorkListItem, status: RecordStatus) => void;
  /** 하나를 열면 이전에 연 행은 닫음 */
  onOpenSwipe: (methods: SwipeableMethods) => void;
};

const ACTION_WIDTH = 76;

/**
 * 08 리스트 행 — 썸네일, 종류, 제목, 감독/작가·출판사·장르, 평점, 날짜, 회차.
 * 왼쪽으로 밀면 상태 빠른 변경(다른 두 상태) → 05 시트가 그 상태를 고른 채로 열림 (날짜 기본 오늘).
 */
export const WorkRow = memo(function WorkRow({
  item,
  matched,
  onPress,
  onQuickStatus,
  onOpenSwipe,
}: RowProps) {
  const { colors } = useTheme();
  const swipe = useRef<SwipeableMethods>(null);
  const others = RECORD_STATUSES.filter((s) => s !== item.status);
  const meta = rowMeta(item, genreName);
  const contentHits = matched?.filter((k) => k !== 'title') ?? [];

  // FlashList 가 칸을 다른 작품에 재사용하면 열려 있던 밀기를 닫아 둠
  useEffect(() => swipe.current?.reset(), [item.workId]);

  return (
    <ReanimatedSwipeable
      ref={swipe}
      friction={1.5}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      onSwipeableWillOpen={() => swipe.current && onOpenSwipe(swipe.current)}
      renderRightActions={() => (
        <View style={styles.actions}>
          {others.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityLabel={`${item.title} 상태를 ${statusLabel(item.type, s)}(으)로 바꾸기`}
              onPress={() => {
                swipe.current?.close();
                onQuickStatus(item, s);
              }}
              style={[
                styles.action,
                {
                  backgroundColor:
                    s === 'planned'
                      ? colors.surface
                      : s === 'done'
                        ? colors[item.type]
                        : colors.elevated,
                  borderColor: colors.border,
                },
              ]}>
              <Text
                variant="caption"
                color={s === 'done' ? (item.type === 'movie' ? 'onMovie' : 'onBook') : 'text'}
                style={styles.actionText}>
                {statusLabel(item.type, s)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.type === 'movie' ? '영화' : '책'} ${item.title}, ${statusLabel(item.type, item.status)}${item.rating ? `, 평점 ${item.rating}` : ''}, ${rowDateLabel(item)}`}
        accessibilityHint="왼쪽으로 밀면 상태를 바꿀 수 있어요"
        accessibilityActions={others.map((s) => ({
          name: s,
          label: `${statusLabel(item.type, s)}(으)로 바꾸기`,
        }))}
        onAccessibilityAction={(e) => onQuickStatus(item, e.nativeEvent.actionName as RecordStatus)}
        onPress={() => onPress(item)}
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: pressed ? colors.surface : colors.background },
        ]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={48}
          fallbackColor={item.palette?.[0]}
          dimmed={item.status === 'planned'}
        />
        <View style={styles.body}>
          <View style={styles.topLine}>
            <Text
              variant="small"
              style={[
                styles.flex,
                { color: item.type === 'movie' ? colors.movie : colors.bookText },
              ]}>
              {item.type === 'movie' ? '영화' : '책'}
            </Text>
            {item.rating !== null ? (
              <Text variant="caption" style={{ color: colors.star }}>
                ★ {item.rating.toFixed(1)}
              </Text>
            ) : null}
          </View>
          <Text variant="bodyMedium" numberOfLines={1}>
            {item.title}
          </Text>
          <SyncBadge workId={item.workId} />
          {meta ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
          <View style={styles.bottomLine}>
            <StatusBadge type={item.type} status={item.status} round={item.latestRound} />
            <Text variant="caption" color={item.statusDate ? 'textSecondary' : 'textDisabled'}>
              {rowDateLabel(item)}
            </Text>
            {contentHits.length ? (
              <Text variant="small" color="textSecondary" style={styles.hit}>
                {contentHits.map((k) => KIND_LABEL[k]).join('·')}에서 찾음
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    </ReanimatedSwipeable>
  );
});

type CellProps = {
  item: WorkListItem;
  width: number;
  onPress: (item: WorkListItem) => void;
};

/** 08 그리드형 — 썸네일 + 제목 + 평점 */
export const WorkGridCell = memo(function WorkGridCell({ item, width, onPress }: CellProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.type === 'movie' ? '영화' : '책'} ${item.title}, ${statusLabel(item.type, item.status)}${item.rating ? `, 평점 ${item.rating}` : ''}`}
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.cell, { width, opacity: pressed ? 0.75 : 1 }]}>
      <Cover
        uri={item.coverUrl}
        cacheKey={item.coverCacheKey}
        title={item.title}
        type={item.type}
        width={width}
        fallbackColor={item.palette?.[0]}
        dimmed={item.status === 'planned'}
      />
      <Text variant="caption" numberOfLines={1}>
        {item.title}
      </Text>
      <Text variant="small" color="textSecondary" numberOfLines={1}>
        {item.rating !== null ? (
          <Text variant="small" style={{ color: colors.star }}>
            ★ {item.rating.toFixed(1)}{' '}
          </Text>
        ) : null}
        {statusLabel(item.type, item.status)}
        {item.latestRound > 1 ? ` · ${item.latestRound}회차` : ''}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  body: { flex: 1, gap: 1 },
  topLine: { flexDirection: 'row', alignItems: 'center' },
  bottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 3,
    flexWrap: 'wrap',
  },
  hit: { marginLeft: 'auto' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row' },
  action: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  actionText: { fontFamily: fonts.sansBold, textAlign: 'center' },
  cell: { gap: spacing.xs, marginBottom: spacing.md, borderRadius: radius.cover },
});
