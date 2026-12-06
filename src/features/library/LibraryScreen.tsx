import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { libraryOrder } from '@/domain/stats';
import type { WorkType } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { LibraryCell } from './LibraryCell';
import { LibraryEmpty } from './LibraryEmpty';

const COLUMNS = 3;
const GUTTER = spacing.lg;
const GAP = spacing.md;

const TYPES = [
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: WorkType; label: string }[];

/**
 * 서재 탭 — MVP 단순 그리드: 10 영화 포스터 / 11 책 표지, 작품당 1칸(최신 회차 기준, §2.3).
 * 최근에 기록을 바꾼 작품부터. 포스터 벽·책장·쌓아보기·정렬·꾸미기는 Phase 2.
 * 데이터는 08 리스트와 같은 캐시(useWorkList).
 */
export function LibraryScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [type, setType] = useState<WorkType>('movie');
  const list = useWorkList();
  const cellWidth = Math.floor((width - GUTTER * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  const items = useMemo(
    () => libraryOrder((list.data ?? []).filter((i) => i.type === type)),
    [list.data, type],
  );

  const open = useCallback((item: WorkListItem) => router.push(`/work/${item.workId}`), []);
  const changeStatus = useCallback(
    (item: WorkListItem) =>
      router.push({
        pathname: '/sheets/status',
        params: {
          workId: item.workId,
          type: item.type,
          title: item.title,
          mode: 'change',
          recordId: item.latestRecordId,
        },
      }),
    [],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: WorkListItem; index: number }) => (
      // 3열 칸 사이 간격 — 가운데 칸만 양옆 여백
      <View
        style={[
          styles.slot,
          { alignItems: ['flex-start', 'center', 'flex-end'][index % COLUMNS] as 'center' },
        ]}>
        <LibraryCell item={item} width={cellWidth} onPress={open} onLongPress={changeStatus} />
      </View>
    ),
    [cellWidth, open, changeStatus],
  );

  const header = (
    <View style={styles.head}>
      <Text variant="title">서재</Text>
      <Segmented options={TYPES} value={type} onChange={setType} />
      {items.length ? (
        <Text variant="caption" color="textSecondary">
          {type === 'movie' ? `${items.length}편` : `${items.length}권`}
        </Text>
      ) : null}
    </View>
  );

  let empty = null;
  if (list.isPending) empty = <ActivityIndicator style={styles.loading} />;
  else if (list.error && !list.data)
    empty = (
      <View style={styles.error}>
        <Text variant="body" color="textSecondary">
          서재를 불러오지 못했어요.
        </Text>
        <Button label="다시 시도" variant="secondary" onPress={() => list.refetch()} />
      </View>
    );
  else empty = <LibraryEmpty type={type} cellWidth={cellWidth} />;

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
      <FlashList
        key={type}
        data={items}
        numColumns={COLUMNS}
        keyExtractor={(it) => it.workId}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        style={{ backgroundColor: colors.background }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: GUTTER, paddingBottom: spacing.xl },
  head: { gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  slot: { flex: 1 },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md },
});
