import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/SyncStatus';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { MenuButton } from '@/components/MenuButton';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { WALL_SORT_LABEL, WALL_SORTS, type WallSort } from '@/domain/posterWall';
import { SHELF_SORT_LABEL, SHELF_SORTS, type ShelfSort } from '@/domain/shelf';
import { STACK_SORT_LABEL, STACK_SORTS, type StackSort } from '@/domain/stack';
import { libraryOrder } from '@/domain/stats';
import type { WorkType } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import { openDecor } from '@/features/decor/openDecor';
import { useLibraryDecor } from '@/queries/settings';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { LibraryCell } from './LibraryCell';
import { LibraryEmpty } from './LibraryEmpty';
import { Bookshelf } from './shelf/Bookshelf';
import { BookStack } from './stack/BookStack';
import { PosterWall } from './wall/PosterWall';

const COLUMNS = 3;
const GUTTER = spacing.lg;
const GAP = spacing.md;

const TYPES = [
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: WorkType; label: string }[];

/** 책 탭 보기 — 책장(11) / 쌓아보기(12) / 목록형 대체 보기(접근성, 표지 그리드) */
type BookView = 'shelf' | 'stack' | 'grid';
const BOOK_VIEWS = [
  { value: 'shelf', label: '책장' },
  { value: 'stack', label: '쌓아보기' },
  { value: 'grid', label: '목록' },
] as const satisfies readonly { value: BookView; label: string }[];

/** 영화 탭 보기 — 포스터 벽(10) / 목록형 대체 보기(포스터 그리드) */
type MovieView = 'wall' | 'grid';
const MOVIE_VIEWS = [
  { value: 'wall', label: '포스터 벽' },
  { value: 'grid', label: '목록' },
] as const satisfies readonly { value: MovieView; label: string }[];

/**
 * 서재 탭 — 작품당 1칸(최신 회차 기준, §2.3). 데이터는 08 리스트와 같은 캐시(useWorkList).
 * 영화: 10 포스터 벽(기본) ⇄ 목록. 책: 11 책장(기본) ⇄ 12 쌓아보기 ⇄ 목록형 대체 보기(표지 그리드).
 * 벽 꾸미기 · 책장 꾸미기 칩 → 21 서재 꾸미기. 저장된 꾸미기를 벽 · 책장 · 쌓아보기에 반영.
 */
export function LibraryScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [type, setType] = useState<WorkType>('movie');
  const [bookView, setBookView] = useState<BookView>('shelf');
  const [sort, setSort] = useState<ShelfSort>('date');
  const [stackSort, setStackSort] = useState<StackSort>('date');
  const [byYear, setByYear] = useState(true);
  const [movieView, setMovieView] = useState<MovieView>('wall');
  const [wallSort, setWallSort] = useState<WallSort>('date');
  const [showPlanned, setShowPlanned] = useState(true);
  const list = useWorkList();
  const decor = useLibraryDecor();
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
      {type === 'movie' ? (
        <View style={styles.tools}>
          <View style={styles.views}>
            <Segmented options={MOVIE_VIEWS} value={movieView} onChange={setMovieView} />
          </View>
          {movieView === 'wall' && items.length ? (
            <MenuButton
              title="정렬"
              label={WALL_SORT_LABEL[wallSort]}
              value={wallSort}
              onChange={setWallSort}
              options={WALL_SORTS.map((s) => ({ value: s, label: WALL_SORT_LABEL[s] }))}
            />
          ) : null}
        </View>
      ) : null}
      {type === 'movie' && movieView === 'wall' && items.length ? (
        <View style={styles.tools}>
          {items.some((i) => i.status === 'planned') ? (
            <Chip
              label="볼 예정도 걸기"
              selected={showPlanned}
              onPress={() => setShowPlanned((v) => !v)}
            />
          ) : null}
          <Chip label="벽 꾸미기" onPress={() => openDecor('wall')} />
        </View>
      ) : null}
      {type === 'book' ? (
        <View style={styles.tools}>
          <View style={styles.views}>
            <Segmented options={BOOK_VIEWS} value={bookView} onChange={setBookView} />
          </View>
          {bookView === 'shelf' && items.length ? (
            <MenuButton
              title="정렬"
              label={SHELF_SORT_LABEL[sort]}
              value={sort}
              onChange={setSort}
              options={SHELF_SORTS.map((s) => ({ value: s, label: SHELF_SORT_LABEL[s] }))}
            />
          ) : null}
          {bookView === 'stack' && items.length ? (
            <MenuButton
              title="정렬"
              label={STACK_SORT_LABEL[stackSort]}
              value={stackSort}
              onChange={setStackSort}
              options={STACK_SORTS.map((s) => ({ value: s, label: STACK_SORT_LABEL[s] }))}
            />
          ) : null}
        </View>
      ) : null}
      {type === 'book' && bookView !== 'grid' && items.length ? (
        <View style={styles.tools}>
          {bookView === 'stack' ? (
            <Chip label="연도별 더미" selected={byYear} onPress={() => setByYear((v) => !v)} />
          ) : null}
          <Chip label="책장 꾸미기" onPress={() => openDecor('shelf')} />
        </View>
      ) : null}
      {/* 쌓아보기는 "더미 N개 · N권"을 따로 보여 줌 */}
      {items.length && !(type === 'book' && bookView === 'stack') ? (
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

  if (type === 'movie' && movieView === 'wall' && items.length) {
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={styles.banner}>
          <OfflineBanner />
        </View>
        <PosterWall
          items={items}
          sort={wallSort}
          showPlanned={showPlanned}
          width={width - GUTTER * 2}
          header={header}
          resetKey={`${wallSort}:${showPlanned}`}
          decor={decor.wall}
        />
      </SafeAreaView>
    );
  }

  if (type === 'book' && bookView === 'shelf' && items.length) {
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={styles.banner}>
          <OfflineBanner />
        </View>
        <Bookshelf
          items={items}
          sort={sort}
          width={width - GUTTER * 2}
          header={header}
          resetKey={sort}
          decor={decor.shelf}
        />
      </SafeAreaView>
    );
  }

  if (type === 'book' && bookView === 'stack' && items.length) {
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={styles.banner}>
          <OfflineBanner />
        </View>
        <BookStack
          items={items}
          sort={stackSort}
          byYear={byYear}
          header={header}
          decor={decor.shelf}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.banner}>
        <OfflineBanner />
      </View>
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
  banner: { paddingHorizontal: GUTTER },
  root: { flex: 1 },
  content: { paddingHorizontal: GUTTER, paddingBottom: spacing.xl },
  head: { gap: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.lg },
  tools: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  views: { width: 240 },
  slot: { flex: 1 },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md },
});
