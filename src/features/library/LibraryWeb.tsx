import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { MenuButton } from '@/components/MenuButton';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { TextButton } from '@/components/TextButton';
import { TextTabs } from '@/components/TextTabs';
import { genreName } from '@/domain/genre';
import { gridColumns } from '@/domain/layout';
import { libraryGroups, libraryRows, type LibraryRow } from '@/domain/library';
import { WALL_SORT_LABEL, WALL_SORTS, type WallSort } from '@/domain/posterWall';
import { SHELF_SORT_LABEL, SHELF_SORTS, type ShelfSort } from '@/domain/shelf';
import { STACK_SORT_LABEL, STACK_SORTS, type StackSort } from '@/domain/stack';
import type { WorkType } from '@/domain/types';
import {
  activeFilterCount,
  collectPeople,
  defaultSortDir,
  EMPTY_FILTER,
  filterChips,
  filterWorks,
  LIST_SORT_LABEL,
  LIST_SORTS,
  removeChip,
  sortWorks,
  type ListFilter,
  type ListSort,
  type WorkListItem,
} from '@/domain/workList';
import { openDecor } from '@/features/decor/openDecor';
import { FilterButton } from '@/features/list/FilterButton';
import { FilterModal } from '@/features/list/FilterModal';
import { openStatusModal } from '@/features/records/openStatusModal';
import { useLibraryDecor } from '@/queries/settings';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { LibraryCell } from './LibraryCell';
import { LibraryEmpty } from './LibraryEmpty';
import { BookshelfWeb } from './shelf/BookshelfWeb';
import { BookStackWeb } from './stack/BookStackWeb';
import { PosterWallWeb } from './wall/PosterWallWeb';

const TYPES = [
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: WorkType; label: string }[];

/** 책 탭 보기 — W5 책장 / 쌓아보기(12) / 목록형 대체 보기(접근성, 표지 그리드) */
type BookView = 'shelf' | 'stack' | 'grid';
const BOOK_VIEWS = [
  { value: 'shelf', label: '책장' },
  { value: 'stack', label: '쌓아보기' },
  { value: 'grid', label: '목록' },
] as const satisfies readonly { value: BookView; label: string }[];

/** 영화 탭 보기 — W4 포스터 벽 / 목록형 대체 보기(포스터 그리드) */
type MovieView = 'wall' | 'grid';
const MOVIE_VIEWS = [
  { value: 'wall', label: '포스터 벽' },
  { value: 'grid', label: '목록' },
] as const satisfies readonly { value: MovieView; label: string }[];

const NO_ITEMS: readonly WorkListItem[] = [];
/** 표지 최소 폭 — 1120px 본문에서 약 6~7열 (SCREENS W4 "약 6열") */
const MIN_CELL = 140;
const GAP = spacing.lg;

const open = (item: WorkListItem) =>
  router.push({ pathname: '/work/[id]', params: { id: item.workId } });
const changeStatus = (item: WorkListItem) =>
  openStatusModal({
    workId: item.workId,
    type: item.type,
    title: item.title,
    recordId: item.latestRecordId,
  });

/**
 * W4 · W5 서재 (웹) — 제목 · 개수 · 영화/책 탭 · 필터(16 모달)·정렬.
 * 영화: W4 포스터 벽(기본, wall/PosterWallWeb) ⇄ 목록.
 * 책: W5 책장(기본, shelf/BookshelfWeb) ⇄ 쌓아보기(stack/BookStackWeb) ⇄ 목록.
 * 목록: 단순 표지 그리드, 날짜순이면 연도 머리로 나눔. 회차 배지 · '예정' 반투명은 10 · 11 칸과 같음. 비면 24.
 * 벽 꾸미기 · 책장 꾸미기 칩 → 21 서재 꾸미기(가운데 모달). 저장된 꾸미기를 벽 · 책장 · 쌓아보기에 반영.
 * MY 의 영화·책 수에서 `?type=book` 으로 바로 책 탭을 열 수 있음.
 */
export function LibraryWeb() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ type?: string }>();
  const decor = useLibraryDecor();
  const list = useWorkList();
  const [type, setTypeState] = useState<WorkType>(params.type === 'book' ? 'book' : 'movie');
  const [filter, setFilter] = useState<ListFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<ListSort>('date');
  const [bookView, setBookView] = useState<BookView>('shelf');
  const [shelfSort, setShelfSort] = useState<ShelfSort>('date');
  const [stackSort, setStackSort] = useState<StackSort>('date');
  const [byYear, setByYear] = useState(true);
  const [movieView, setMovieView] = useState<MovieView>('wall');
  const [wallSort, setWallSort] = useState<WallSort>('date');
  const [showPlanned, setShowPlanned] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [width, setWidth] = useState(0);

  // MY 에서 다른 종류로 다시 들어오면 그 탭으로 (렌더 중에 맞춤)
  const [seenParam, setSeenParam] = useState(params.type);
  if (seenParam !== params.type) {
    setSeenParam(params.type);
    if (params.type === 'movie' || params.type === 'book') setTypeState(params.type);
  }
  const setType = (t: WorkType) => {
    setTypeState(t);
    // 감독·작가 필터는 종류마다 달라 탭을 바꾸면 비움
    setFilter(EMPTY_FILTER);
  };

  const all = list.data ?? NO_ITEMS;
  const tabs = useMemo(() => ({ scope: type, status: 'all' as const }), [type]);
  const ofType = useMemo(() => all.filter((i) => i.type === type), [all, type]);
  const items = useMemo(
    () =>
      sortWorks(
        filterWorks(all, { tabs, filter, text: '', serverMatches: null }),
        sort,
        defaultSortDir(sort),
      ),
    [all, tabs, filter, sort],
  );
  // 종류 옆 개수 — 종류를 바꾸면 필터가 비므로 필터와 상관없이 그 종류 전체
  const types = useMemo(
    () =>
      TYPES.map((t) => ({
        ...t,
        count: list.data ? all.filter((i) => i.type === t.value).length : undefined,
      })),
    [all, list.data],
  );
  const people = useMemo(() => collectPeople(ofType), [ofType]);
  const countFor = useCallback(
    (f: ListFilter) => filterWorks(all, { tabs, filter: f, text: '', serverMatches: null }).length,
    [all, tabs],
  );

  const columns = gridColumns(width, MIN_CELL, GAP);
  const cellWidth = width > 0 ? Math.floor((width - GAP * (columns - 1)) / columns) : MIN_CELL;
  const rows = useMemo(
    () => libraryRows(libraryGroups(items, sort === 'date'), columns),
    [items, sort, columns],
  );
  const chips = filterChips(filter, genreName);
  const unit = type === 'movie' ? '편' : '권';
  const shelfMode = type === 'book' && bookView === 'shelf';
  const stackMode = type === 'book' && bookView === 'stack';
  const wallMode = type === 'movie' && movieView === 'wall';

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const header = (
    <PageContainer style={styles.header}>
      <View style={styles.titleBlock}>
        <View style={styles.titleRow}>
          <Text variant="title" accessibilityRole="header">
            서재
          </Text>
          {list.data && items.length !== ofType.length ? (
            <Text color="textSecondary">
              {`${ofType.length.toLocaleString()}${unit} 중 ${items.length.toLocaleString()}${unit}`}
            </Text>
          ) : null}
        </View>
        <TextTabs label="종류" options={types} value={type} onChange={setType} underline />
      </View>
      <View style={styles.toolbar}>
        {type === 'movie' ? (
          <TextTabs label="보기" options={MOVIE_VIEWS} value={movieView} onChange={setMovieView} />
        ) : (
          <TextTabs label="보기" options={BOOK_VIEWS} value={bookView} onChange={setBookView} />
        )}
        <View style={styles.flex} />
        {stackMode ? (
          <TextButton label="연도별 더미" checked={byYear} onPress={() => setByYear((v) => !v)} />
        ) : null}
        {wallMode ? (
          <TextButton
            label="볼 예정도 걸기"
            checked={showPlanned}
            onPress={() => setShowPlanned((v) => !v)}
          />
        ) : null}
        {wallMode ? <TextButton label="벽 꾸미기" onPress={() => openDecor('wall')} /> : null}
        {shelfMode || stackMode ? (
          <TextButton label="책장 꾸미기" onPress={() => openDecor('shelf')} />
        ) : null}
        <FilterButton plain count={activeFilterCount(filter)} onPress={() => setFilterOpen(true)} />
        {wallMode ? (
          <MenuButton
            plain
            title="정렬"
            label={WALL_SORT_LABEL[wallSort]}
            value={wallSort}
            onChange={setWallSort}
            options={WALL_SORTS.map((s) => ({ value: s, label: WALL_SORT_LABEL[s] }))}
          />
        ) : shelfMode ? (
          <MenuButton
            plain
            title="정렬"
            label={SHELF_SORT_LABEL[shelfSort]}
            value={shelfSort}
            onChange={setShelfSort}
            options={SHELF_SORTS.map((s) => ({ value: s, label: SHELF_SORT_LABEL[s] }))}
          />
        ) : stackMode ? (
          <MenuButton
            plain
            title="정렬"
            label={STACK_SORT_LABEL[stackSort]}
            value={stackSort}
            onChange={setStackSort}
            options={STACK_SORTS.map((s) => ({ value: s, label: STACK_SORT_LABEL[s] }))}
          />
        ) : (
          <MenuButton
            plain
            title="정렬"
            label={LIST_SORT_LABEL[sort]}
            value={sort}
            onChange={setSort}
            options={LIST_SORTS.map((s) => ({ value: s, label: LIST_SORT_LABEL[s] }))}
          />
        )}
      </View>
      {chips.length ? (
        <View style={styles.conditions}>
          {chips.map((c) => (
            <TextButton
              key={c.key}
              strong
              label={`${c.label} ✕`}
              accessibilityLabel={`${c.label} 조건 지우기`}
              onPress={() => setFilter(removeChip(filter, c.key))}
            />
          ))}
        </View>
      ) : null}
      {/* 열 수를 정할 본문 폭 */}
      <View onLayout={onLayout} style={styles.measure} />
    </PageContainer>
  );

  let empty = null;
  if (list.isPending) {
    empty = <ActivityIndicator style={styles.loading} color={colors.textSecondary} />;
  } else if (list.error && !list.data) {
    empty = (
      <PageContainer style={styles.message}>
        <Text color="textSecondary">서재를 불러오지 못했어요.</Text>
        <Button label="다시 시도" variant="secondary" onPress={() => list.refetch()} />
      </PageContainer>
    );
  } else if (ofType.length) {
    empty = (
      <PageContainer style={styles.message}>
        <Text color="textSecondary">조건에 맞는 작품이 없어요.</Text>
        <Button label="필터 지우기" variant="secondary" onPress={() => setFilter(EMPTY_FILTER)} />
      </PageContainer>
    );
  } else {
    empty = (
      <PageContainer maxWidth={560}>
        <LibraryEmpty type={type} cellWidth={150} />
      </PageContainer>
    );
  }

  const renderItem = ({ item: row }: { item: LibraryRow<WorkListItem> }) => (
    <PageContainer>
      {row.kind === 'head' ? (
        <View style={[styles.year, { borderBottomColor: colors.border }]}>
          <Text variant="heading">{row.label}</Text>
          <Text variant="caption" color="textSecondary">
            {row.count.toLocaleString()}
            {unit}
          </Text>
        </View>
      ) : (
        <View style={styles.row}>
          {row.items.map((it) => (
            <LibraryCell
              key={it.workId}
              item={it}
              width={cellWidth}
              onPress={open}
              onLongPress={changeStatus}
            />
          ))}
        </View>
      )}
    </PageContainer>
  );

  const filterModal = (
    <FilterModal
      visible={filterOpen}
      value={filter}
      people={people}
      countFor={countFor}
      onClose={() => setFilterOpen(false)}
      onApply={(f) => {
        setFilter(f);
        setFilterOpen(false);
      }}
    />
  );

  if (wallMode && width > 0 && items.length) {
    return (
      <View style={[styles.root, { backgroundColor: colors.page }]}>
        <PosterWallWeb
          items={items}
          sort={wallSort}
          showPlanned={showPlanned}
          width={width}
          header={header}
          resetKey={`${wallSort}:${showPlanned}:${JSON.stringify(filter)}`}
          onChangeStatus={changeStatus}
          decor={decor.wall}
        />
        {filterModal}
      </View>
    );
  }

  if (shelfMode && width > 0 && items.length) {
    return (
      <View style={[styles.root, { backgroundColor: colors.page }]}>
        <BookshelfWeb
          items={items}
          sort={shelfSort}
          width={width}
          header={header}
          resetKey={`${shelfSort}:${JSON.stringify(filter)}`}
          decor={decor.shelf}
        />
        {filterModal}
      </View>
    );
  }

  if (stackMode && width > 0 && items.length) {
    return (
      <View style={[styles.root, { backgroundColor: colors.page }]}>
        <BookStackWeb
          items={items}
          sort={stackSort}
          byYear={byYear}
          width={width}
          header={header}
          decor={decor.shelf}
        />
        {filterModal}
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      <FlatList
        key={type}
        data={width > 0 ? rows : []}
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={width > 0 || !list.data ? empty : undefined}
        contentContainerStyle={styles.content}
        initialNumToRender={8}
        windowSize={7}
      />
      {filterModal}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: spacing.xxl, paddingBottom: 80 },
  header: { gap: spacing.lg, paddingBottom: spacing.lg },
  titleBlock: { gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.xl },
  conditions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
  flex: { flexGrow: 1 },
  measure: { width: '100%', height: 0 },
  loading: { marginTop: spacing.xxl },
  message: { gap: spacing.md, alignItems: 'flex-start' },
  year: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    marginBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: 'row', gap: GAP },
});
