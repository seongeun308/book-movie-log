import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { MenuButton } from '@/components/MenuButton';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { genreName } from '@/domain/genre';
import type { SearchScope } from '@/domain/search';
import type { RecordStatus } from '@/domain/types';
import { collectTags } from '@/domain/tags';
import {
  activeFilterCount,
  applyListQuery,
  collectPeople,
  DEFAULT_TABS,
  EMPTY_FILTER,
  filterChips,
  filterWorks,
  LIST_SORT_LABEL,
  LIST_SORTS,
  removeChip,
  statusTabLabel,
  type ListFilter,
  type ListSort,
  type ListTabs,
  type StatusTab,
  type WorkListItem,
} from '@/domain/workList';
import type { RecordSearchKind } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { FilterSheet } from './FilterSheet';
import { WorkGridCell, WorkRow } from './WorkRow';

export type ListSearch = {
  text: string;
  onChangeText: (text: string) => void;
  /** 서버(리뷰·문장)에서 찾은 작품 — 아직 없거나 쓸 수 없으면 null */
  matches: ReadonlyMap<string, RecordSearchKind[]> | null;
  searching: boolean;
  /** 오프라인이라 리뷰·문장 내용 검색을 못 함 (26 — 제목은 기기에서 거름) */
  contentOffline?: boolean;
};

type Props = {
  items: readonly WorkListItem[] | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  search: ListSearch;
  onOpen: (item: WorkListItem) => void;
  onQuickStatus: (item: WorkListItem, status: RecordStatus) => void;
  onAdd?: () => void;
  /** 목록 맨 위에 함께 스크롤되는 머리 (화면 제목 등) */
  header?: ReactElement;
  /** 처음 열 때 걸어 둘 범위 탭·필터 — 07-2 "기록 전체 보기" (바꾸려면 key 로 다시 마운트) */
  initial?: WorkListInitial;
};

export type WorkListInitial = { tabs?: Partial<ListTabs>; filter?: Partial<ListFilter> };

type ViewMode = 'list' | 'grid';

const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: SearchScope; label: string }[];
const STATUS_TABS: StatusTab[] = ['all', 'planned', 'in_progress', 'done'];
const NO_ITEMS: readonly WorkListItem[] = [];
const GRID_COLUMNS = 3;
const GRID_GUTTER = 10;

/**
 * 08 리스트 — 범위·상태 탭, 내 기록 검색, 필터(16)·칩, 정렬 6종, 리스트형/그리드형.
 * 전체 작품을 받아 두고 domain/workList 로 거르므로 조건을 바꾸면 바로 반영됨.
 */
export function WorkListView({
  items,
  loading,
  error,
  onRetry,
  search,
  onOpen,
  onQuickStatus,
  onAdd,
  header,
  initial,
}: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [tabs, setTabs] = useState<ListTabs>(() => ({ ...DEFAULT_TABS, ...initial?.tabs }));
  const [filter, setFilter] = useState<ListFilter>(() => ({ ...EMPTY_FILTER, ...initial?.filter }));
  const [sort, setSort] = useState<ListSort>('recent');
  const [view, setView] = useState<ViewMode>('list');
  const [sheetOpen, setSheetOpen] = useState(false);
  const openSwipe = useRef<SwipeableMethods | null>(null);

  const all = items ?? NO_ITEMS;
  const serverMatches = useMemo(
    () => (search.matches ? new Set(search.matches.keys()) : null),
    [search.matches],
  );
  const list = useMemo(
    () => applyListQuery(all, { tabs, filter, sort, text: search.text, serverMatches }),
    [all, tabs, filter, sort, search.text, serverMatches],
  );
  const people = useMemo(() => collectPeople(all), [all]);
  const tags = useMemo(() => collectTags(all.map((i) => i.tags)), [all]);
  const countFor = useCallback(
    (f: ListFilter) =>
      filterWorks(all, { tabs, filter: f, text: search.text, serverMatches }).length,
    [all, tabs, search.text, serverMatches],
  );
  const chips = filterChips(filter, genreName);
  const filterCount = activeFilterCount(filter);

  const onOpenSwipe = useCallback((m: SwipeableMethods) => {
    if (openSwipe.current && openSwipe.current !== m) openSwipe.current.close();
    openSwipe.current = m;
  }, []);
  const closeSwipe = () => {
    openSwipe.current?.close();
    openSwipe.current = null;
  };

  const cellWidth = (width - GRID_GUTTER) / GRID_COLUMNS - GRID_GUTTER;
  const renderItem = useCallback(
    ({ item }: { item: WorkListItem }) =>
      view === 'grid' ? (
        <View style={styles.gridCell}>
          <WorkGridCell item={item} width={cellWidth} onPress={onOpen} />
        </View>
      ) : (
        <WorkRow
          item={item}
          matched={search.matches?.get(item.workId)}
          onPress={onOpen}
          onQuickStatus={onQuickStatus}
          onOpenSwipe={onOpenSwipe}
        />
      ),
    [view, cellWidth, onOpen, onQuickStatus, onOpenSwipe, search.matches],
  );

  const listHeader = (
    <View style={[styles.header, view === 'grid' && styles.gridHeader]}>
      {header}
      <Segmented
        options={SCOPES}
        value={tabs.scope}
        onChange={(scope) => setTabs((t) => ({ ...t, scope }))}
      />
      <Segmented
        options={STATUS_TABS.map((s) => ({ value: s, label: statusTabLabel(tabs.scope, s) }))}
        value={tabs.status}
        onChange={(status) => setTabs((t) => ({ ...t, status }))}
      />
      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={15} />
        <TextInput
          autoComplete="off"
          value={search.text}
          onChangeText={search.onChangeText}
          placeholder="제목 · 리뷰 · 문장 검색"
          placeholderTextColor={colors.textDisabled}
          accessibilityLabel="내 기록 검색: 제목, 리뷰, 문장"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {search.searching ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
      </View>
      {search.contentOffline && search.text.trim() ? (
        <Text variant="caption" color="textSecondary">
          오프라인이라 제목으로만 찾았어요. 리뷰 · 문장 내용 검색은 연결되면 할 수 있어요.
        </Text>
      ) : null}
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={filterCount ? `필터, ${filterCount}개 적용됨` : '필터'}
          onPress={() => setSheetOpen(true)}
          hitSlop={6}
          style={({ pressed }) => [
            styles.filterButton,
            {
              backgroundColor: filterCount ? colors.primary : colors.surface,
              opacity: pressed ? 0.75 : 1,
            },
          ]}>
          <SymbolView
            name="line.3.horizontal.decrease"
            tintColor={filterCount ? colors.onPrimary : colors.text}
            size={14}
          />
          <Text variant="caption" color={filterCount ? 'onPrimary' : 'text'}>
            필터{filterCount ? ` ${filterCount}` : ''}
          </Text>
        </Pressable>
        <Text variant="caption" color="textSecondary" style={styles.flex}>
          {loading ? '' : `${list.length.toLocaleString()}개`}
        </Text>
        <MenuButton
          title="정렬"
          label={LIST_SORT_LABEL[sort]}
          value={sort}
          onChange={setSort}
          options={LIST_SORTS.map((s) => ({ value: s, label: LIST_SORT_LABEL[s] }))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={view === 'list' ? '그리드형으로 보기' : '리스트형으로 보기'}
          onPress={() => setView(view === 'list' ? 'grid' : 'list')}
          hitSlop={6}
          style={({ pressed }) => [
            styles.iconButton,
            { backgroundColor: colors.surface, opacity: pressed ? 0.75 : 1 },
          ]}>
          <SymbolView
            name={view === 'list' ? 'square.grid.3x3' : 'list.bullet'}
            tintColor={colors.text}
            size={15}
          />
        </Pressable>
      </View>
      {chips.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipScroll}>
          {chips.map((c) => (
            <Chip
              key={c.key}
              label={`${c.label} ✕`}
              selected
              onPress={() => setFilter((f) => removeChip(f, c.key))}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
  ) : error ? (
    <View style={styles.center}>
      <Text color="textSecondary">{error.message}</Text>
      <Button label="다시 시도" variant="secondary" onPress={onRetry} />
    </View>
  ) : all.length === 0 ? (
    <View style={styles.center}>
      <Text color="textSecondary" style={styles.emptyText}>
        아직 기록이 없어요.{'\n'}본 영화나 읽은 책을 추가해 보세요.
      </Text>
      {onAdd ? <Button label="기록 추가" onPress={onAdd} /> : null}
    </View>
  ) : (
    <View style={styles.center}>
      <Text color="textSecondary" style={styles.emptyText}>
        {search.text.trim() ? '검색 결과가 없어요.' : '조건에 맞는 작품이 없어요.'}
      </Text>
      {filterCount || tabs.status !== 'all' || tabs.scope !== 'all' ? (
        <Button
          label="조건 모두 지우기"
          variant="secondary"
          onPress={() => {
            setFilter(EMPTY_FILTER);
            setTabs(DEFAULT_TABS);
          }}
        />
      ) : null}
    </View>
  );

  return (
    <>
      <FlashList
        key={view}
        data={list}
        numColumns={view === 'grid' ? GRID_COLUMNS : 1}
        keyExtractor={(it) => it.workId}
        renderItem={renderItem}
        extraData={search.matches}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={empty}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={closeSwipe}
        contentContainerStyle={view === 'grid' ? styles.gridContent : undefined}
        style={{ backgroundColor: colors.background }}
      />
      <FilterSheet
        visible={sheetOpen}
        value={filter}
        people={people}
        tags={tags}
        countFor={countFor}
        onClose={() => setSheetOpen(false)}
        onApply={(f) => {
          setFilter(f);
          setSheetOpen(false);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    minHeight: 40,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, paddingVertical: spacing.sm },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  chipScroll: { marginHorizontal: -spacing.lg },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  gridContent: { paddingHorizontal: GRID_GUTTER / 2 },
  // 그리드 바깥 여백만큼 되돌려 리스트형과 머리 위치를 맞춤
  gridHeader: { marginHorizontal: -GRID_GUTTER / 2 },
  gridCell: { paddingHorizontal: GRID_GUTTER / 2, alignItems: 'center' },
  loading: { marginTop: spacing.xxxl },
  center: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xxl },
  emptyText: { textAlign: 'center', lineHeight: 22 },
});
