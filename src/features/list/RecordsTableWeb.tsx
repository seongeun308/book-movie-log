import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { MenuButton } from '@/components/MenuButton';
import { SearchField } from '@/components/SearchField';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { TextButton } from '@/components/TextButton';
import { TextTabs } from '@/components/TextTabs';
import { genreName } from '@/domain/genre';
import { formatRating } from '@/domain/rating';
import type { SearchScope } from '@/domain/search';
import { collectTags } from '@/domain/tags';
import {
  activeFilterCount,
  applyListQuery,
  collectPeople,
  DEFAULT_TABS,
  defaultSortDir,
  EMPTY_FILTER,
  filterChips,
  filterWorks,
  LIST_SORT_LABEL,
  LIST_SORTS,
  removeChip,
  rowDateLabel,
  statusTabLabel,
  type ListFilter,
  type ListSort,
  type ListTabs,
  type SortDir,
  type StatusTab,
  type WorkListItem,
} from '@/domain/workList';
import { openNewRoundModal, openStatusModal } from '@/features/records/openStatusModal';
import { showActions } from '@/lib/actionSheet';
import type { WebPressState } from '@/lib/responsive';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useMyRecordSearch, useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { fonts, numeric, radius, spacing } from '@/theme/tokens';

import { FilterButton } from './FilterButton';
import { FilterModal } from './FilterModal';

const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: SearchScope; label: string }[];
const STATUS_TABS: StatusTab[] = ['all', 'planned', 'in_progress', 'done'];
const NO_ITEMS: readonly WorkListItem[] = [];
/** 한 쪽에 그리는 행 수 — 1,000건이어도 그리는 양은 이만큼 (페이지 나누기) */
const PAGE_SIZE = 50;

type Column = {
  key: string;
  label: string;
  sort?: ListSort;
  width?: number;
  /** 남는 폭을 차지하는 열 (제목) */
  grow?: boolean;
};

/** 열 폭 — 가장 긴 값 + 양옆 같은 여백. 값도 제목도 열 가운데라 열 사이가 고르게 보임 */
const WIDTH = {
  type: 72,
  round: 96,
  status: 96,
  date: 120,
  rating: 88,
  count: 72,
  menu: 48,
} as const;

const COLUMNS: Column[] = [
  { key: 'title', label: '제목 · 저자', sort: 'title', grow: true },
  { key: 'type', label: '종류', width: WIDTH.type },
  { key: 'round', label: '회차', sort: 'rounds', width: WIDTH.round },
  { key: 'status', label: '상태', width: WIDTH.status },
  { key: 'date', label: '날짜', sort: 'date', width: WIDTH.date },
  { key: 'rating', label: '평점', sort: 'rating', width: WIDTH.rating },
  { key: 'reviews', label: '리뷰', sort: 'reviews', width: WIDTH.count },
  { key: 'quotes', label: '문장', sort: 'quotes', width: WIDTH.count },
  { key: 'menu', label: '', width: WIDTH.menu },
];
const TITLE_MIN = 260;
/** 좁은 창에서는 이 폭 아래로 줄이지 않고 표만 가로 스크롤 */
const TABLE_MIN_WIDTH =
  TITLE_MIN + COLUMNS.reduce((s, c) => s + (c.width ?? 0), 0) + spacing.lg * 2;

type Props = {
  /** 기간(from·to)은 머리(주/월/년·전체)와 같은 값 — RecordsWeb 이 가짐 */
  filter: ListFilter;
  onFilter: (f: ListFilter) => void;
  initialTabs?: Partial<ListTabs>;
};

/**
 * W17 기록 리스트 (웹 표) — 범위·상태 · 검색 · 필터(16 모달) · 칩 · 건수 → 표.
 * 열 제목을 누르면 정렬(다시 누르면 방향 반대, 기본 날짜 최신순 · 규칙은 08 domain sortWorks),
 * 제목을 누르면 W3, 상태 배지·행 끝 메뉴로 W11 (iOS 행 밀기 대신). 50행씩 페이지로 나눔.
 */
export function RecordsTableWeb({ filter, onFilter, initialTabs }: Props) {
  const { colors } = useTheme();
  const list = useWorkList();
  const [tabs, setTabs] = useState<ListTabs>(() => ({ ...DEFAULT_TABS, ...initialTabs }));
  const [sort, setSort] = useState<ListSort>('date');
  const [dir, setDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);

  // 08 과 같은 내 기록 검색 (제목은 바로, 리뷰·문장 내용은 서버)
  const [text, setText] = useState('');
  const debounced = useDebouncedValue(text.trim(), 300);
  const search = useMyRecordSearch(debounced);
  const fresh = !!text.trim() && debounced === text.trim() && !search.isPlaceholderData;
  const serverMatches = useMemo(
    () => (fresh && search.data ? new Set(search.data.keys()) : null),
    [fresh, search.data],
  );

  const all = list.data ?? NO_ITEMS;
  const rows = useMemo(
    () => applyListQuery(all, { tabs, filter, sort, dir, text, serverMatches }),
    [all, tabs, filter, sort, dir, text, serverMatches],
  );
  // 종류 옆 개수 — 고른 상태 · 필터 · 검색까지 거른 수라, 눌렀을 때 나올 줄 수와 같음
  const scopes = useMemo(
    () =>
      SCOPES.map((s) => ({
        ...s,
        count: list.data
          ? filterWorks(all, { tabs: { ...tabs, scope: s.value }, filter, text, serverMatches })
              .length
          : undefined,
      })),
    [all, list.data, tabs, filter, text, serverMatches],
  );
  const people = useMemo(() => collectPeople(all), [all]);
  const tags = useMemo(() => collectTags(all.map((i) => i.tags)), [all]);
  const countFor = useCallback(
    (f: ListFilter) => filterWorks(all, { tabs, filter: f, text, serverMatches }).length,
    [all, tabs, text, serverMatches],
  );
  // 기간은 위 머리(주/월/년·직접 지정)가 이미 보여 주고 "전체"로 지움 → 칩으로 또 보이지 않음
  const chips = filterChips(filter, genreName).filter((c) => c.key !== 'period');
  const filterCount = activeFilterCount(filter);

  // 조건이 바뀌면 첫 쪽부터 — 렌더 중에 맞춤
  const conditionKey = JSON.stringify([tabs, filter, sort, dir, text, serverMatches?.size]);
  const [seenKey, setSeenKey] = useState(conditionKey);
  if (seenKey !== conditionKey) {
    setSeenKey(conditionKey);
    setPage(0);
  }
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const sortBy = (s: ListSort) => {
    if (s === sort) setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSort(s);
      setDir(defaultSortDir(s));
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <TextTabs
          label="종류"
          options={scopes}
          value={tabs.scope}
          onChange={(scope) => setTabs((t) => ({ ...t, scope }))}
        />
        <MenuButton
          plain
          title="상태"
          label={tabs.status === 'all' ? '상태 전체' : statusTabLabel(tabs.scope, tabs.status)}
          value={tabs.status}
          onChange={(status) => setTabs((t) => ({ ...t, status }))}
          options={STATUS_TABS.map((s) => ({ value: s, label: statusTabLabel(tabs.scope, s) }))}
        />
        <FilterButton plain count={filterCount} onPress={() => setFilterOpen(true)} />
        {fresh || !text.trim() ? null : (
          <ActivityIndicator size="small" color={colors.textSecondary} />
        )}
        <View style={styles.flex} />
        <View style={styles.search}>
          <SearchField value={text} onChangeText={setText} placeholder="제목 · 리뷰 · 문장 검색" />
        </View>
        <MenuButton
          plain
          title="정렬"
          label={`${LIST_SORT_LABEL[sort]}${dir === defaultSortDir(sort) ? '' : ' (반대로)'}`}
          value={sort}
          onChange={(s) => {
            setSort(s);
            setDir(defaultSortDir(s));
          }}
          options={LIST_SORTS.map((s) => ({ value: s, label: LIST_SORT_LABEL[s] }))}
        />
      </View>
      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((c) => (
            <TextButton
              key={c.key}
              strong
              label={`${c.label} ✕`}
              accessibilityLabel={`${c.label} 조건 지우기`}
              onPress={() => onFilter(removeChip(filter, c.key))}
            />
          ))}
        </View>
      ) : null}

      {list.isPending ? (
        <TableSkeleton />
      ) : list.error ? (
        <View style={styles.center}>
          <Text color="textSecondary">{list.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => list.refetch()} />
        </View>
      ) : (
        <ScrollView horizontal contentContainerStyle={styles.hscroll}>
          <View
            role="table"
            aria-label="기록 리스트"
            style={[styles.table, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <View
              role="row"
              style={[
                styles.tr,
                styles.thead,
                { borderBottomColor: colors.border, backgroundColor: colors.background },
              ]}>
              {COLUMNS.map((c) => (
                <HeaderCell
                  key={c.key}
                  column={c}
                  active={c.sort === sort}
                  dir={dir}
                  onSort={sortBy}
                />
              ))}
            </View>
            {visible.length ? (
              visible.map((item) => <TableRow key={item.workId} item={item} />)
            ) : (
              <View style={styles.center}>
                <Text color="textSecondary">
                  {all.length === 0
                    ? '아직 기록이 없어요. 본 영화나 읽은 책을 추가해 보세요.'
                    : text.trim()
                      ? '검색 결과가 없어요.'
                      : '조건에 맞는 작품이 없어요.'}
                </Text>
                {all.length && (filterCount || tabs.status !== 'all' || tabs.scope !== 'all') ? (
                  <Button
                    label="조건 모두 지우기"
                    variant="secondary"
                    onPress={() => {
                      onFilter(EMPTY_FILTER);
                      setTabs(DEFAULT_TABS);
                    }}
                  />
                ) : null}
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {pages > 1 ? (
        <View style={styles.pager} role="navigation" aria-label="쪽 이동">
          <PageButton label="이전" disabled={current === 0} onPress={() => setPage(current - 1)} />
          <Text variant="caption" color="textSecondary">
            {(current * PAGE_SIZE + 1).toLocaleString()}–
            {Math.min((current + 1) * PAGE_SIZE, rows.length).toLocaleString()} /{' '}
            {rows.length.toLocaleString()} · {current + 1}/{pages}쪽
          </Text>
          <PageButton
            label="다음"
            disabled={current >= pages - 1}
            onPress={() => setPage(current + 1)}
          />
        </View>
      ) : null}

      <FilterModal
        visible={filterOpen}
        value={filter}
        people={people}
        tags={tags}
        countFor={countFor}
        onClose={() => setFilterOpen(false)}
        onApply={(f) => {
          onFilter(f);
          setFilterOpen(false);
        }}
      />
    </View>
  );
}

function HeaderCell({
  column,
  active,
  dir,
  onSort,
}: {
  column: Column;
  active: boolean;
  dir: SortDir;
  onSort: (s: ListSort) => void;
}) {
  const { colors } = useTheme();
  const cellStyle = [
    styles.th,
    column.grow ? styles.grow : [styles.valueHead, { width: column.width }],
  ];
  if (!column.sort) {
    return (
      <View role="columnheader" style={cellStyle}>
        <Text variant="caption" color="textSecondary">
          {column.label}
        </Text>
      </View>
    );
  }
  const sortKey = column.sort;
  return (
    <Pressable
      role="columnheader"
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      accessibilityLabel={`${column.label}, 눌러서 정렬`}
      onPress={() => onSort(sortKey)}
      style={({ hovered }: WebPressState) => [
        cellStyle,
        styles.sortable,
        { opacity: hovered && !active ? 0.7 : 1 },
      ]}>
      <Text
        variant="caption"
        color={active ? 'text' : 'textSecondary'}
        style={active && styles.bold}>
        {column.label}
      </Text>
      {/* 폭을 차지하지 않게 겹쳐 둠 — 화살표가 붙어도 열 제목이 값과 같은 가운데에 */}
      {active ? (
        <View style={styles.arrowSlot}>
          <SymbolView
            name={dir === 'asc' ? 'chevron.up' : 'chevron.down'}
            size={14}
            tintColor={colors.text}
            style={styles.arrow}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

const TableRow = memo(function TableRow({ item }: { item: WorkListItem }) {
  const { colors } = useTheme();
  const [hovered, setHovered] = useState(false);
  const openWork = () => router.push(`/work/${item.workId}`);
  const changeStatus = () =>
    openStatusModal({
      workId: item.workId,
      type: item.type,
      title: item.title,
      recordId: item.latestRecordId,
    });
  const openMenu = () =>
    showActions(
      item.title,
      [
        { label: '상태 · 날짜 바꾸기', onPress: changeStatus },
        { label: '새 회차 추가', onPress: () => openNewRoundModal(item.workId) },
        { label: '작품 상세 보기', onPress: openWork },
      ],
      { waitForDismiss: false },
    );

  return (
    <View
      role="row"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={[
        styles.tr,
        styles.row,
        {
          borderBottomColor: colors.border,
          backgroundColor: hovered ? colors.background : 'transparent',
        },
      ]}>
      <View role="cell" style={[styles.td, styles.grow, styles.titleCell]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={32}
          fallbackColor={item.palette?.[0]}
        />
        <View style={styles.titleText}>
          <Pressable
            accessibilityRole="link"
            onPress={openWork}
            style={({ hovered: h }: WebPressState) => ({ opacity: h ? 0.7 : 1 })}>
            <Text variant="bodyMedium" numberOfLines={1} style={styles.titleLink}>
              {item.title}
            </Text>
          </Pressable>
          {item.creators.length || item.publisher ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {[item.creators.slice(0, 2).join(', '), item.publisher].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
      </View>
      <Cell width={WIDTH.type}>
        <Text variant="caption">{item.type === 'movie' ? '영화' : '책'}</Text>
      </Cell>
      <Cell width={WIDTH.round}>
        <Text variant="caption">
          {item.latestRound}회차
          {item.roundCount > 1 ? (
            <Text variant="small" color="textSecondary">
              {' '}
              · {item.roundCount}번
            </Text>
          ) : null}
        </Text>
      </Cell>
      <Cell width={WIDTH.status}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title} 상태 · 날짜 바꾸기`}
          onPress={changeStatus}
          style={({ hovered: h }: WebPressState) => ({ opacity: h ? 0.75 : 1 })}>
          <StatusBadge type={item.type} status={item.status} />
        </Pressable>
      </Cell>
      <Cell width={WIDTH.date}>
        <Text variant="caption" color={item.statusDate ? 'text' : 'textDisabled'} style={numeric}>
          {rowDateLabel(item)}
        </Text>
      </Cell>
      <Cell width={WIDTH.rating}>
        {item.rating != null ? (
          <Text variant="caption" style={{ color: colors.star }}>
            ★{' '}
            <Text variant="caption" style={numeric}>
              {formatRating(item.rating)}
            </Text>
          </Text>
        ) : (
          <Text variant="caption" color="textDisabled">
            —
          </Text>
        )}
      </Cell>
      <CountCell value={item.reviewCount} />
      <CountCell value={item.quoteCount} />
      <Cell width={WIDTH.menu}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title} 메뉴`}
          onPress={openMenu}
          style={({ hovered: h }: WebPressState) => [
            styles.menu,
            { backgroundColor: h ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="ellipsis" size={18} tintColor={colors.textSecondary} />
        </Pressable>
      </Cell>
    </View>
  );
});

/** 처음 불러오는 동안 — 표 테두리 안에 행 6줄을 같은 높이로 비워 둠 */
function TableSkeleton() {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel="기록을 불러오는 중"
      aria-busy
      style={[styles.table, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={[styles.thead, { borderColor: colors.border }]} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={[styles.row, styles.skeletonRow, { borderColor: colors.border }]}>
          <Skeleton width={40} height={56} radius={radius.cover} />
          <View style={styles.skeletonText}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="24%" height={12} />
          </View>
          <Skeleton width={72} height={24} radius={radius.pill} />
          <Skeleton width={88} height={14} />
        </View>
      ))}
    </View>
  );
}

function Cell({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <View role="cell" style={[styles.td, styles.valueCell, { width }]}>
      {children}
    </View>
  );
}

/** 리뷰 · 문장 개수 — 무엇의 개수인지는 열 제목이 말함 */
function CountCell({ value }: { value: number }) {
  return (
    <Cell width={WIDTH.count}>
      <Text variant="caption" color={value ? 'text' : 'textDisabled'} style={numeric}>
        {value ? value.toLocaleString() : '—'}
      </Text>
    </Cell>
  );
}

function PageButton({
  label,
  disabled,
  onPress,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.pageButton,
        outlineButton(colors, hovered && !disabled),
      ]}>
      <Text variant="caption" color={disabled ? 'textDisabled' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: spacing.xl,
    rowGap: spacing.xs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
  // 가로로 놓아야 검색칸 높이가 눌리지 않음 (검색칸이 flex 1)
  search: { flexDirection: 'row', flexGrow: 1, flexBasis: 220, minWidth: 200, maxWidth: 320 },
  loading: { marginTop: spacing.xxxl },
  center: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xxl },
  hscroll: { flexGrow: 1 },
  table: {
    flex: 1,
    minWidth: TABLE_MIN_WIDTH,
    borderWidth: 1,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg },
  thead: { borderBottomWidth: 1, minHeight: 40 },
  row: { borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 64 },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  skeletonText: { flex: 1, gap: spacing.xs },
  th: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  valueHead: { justifyContent: 'center' },
  valueCell: { alignItems: 'center' },
  arrowSlot: { width: 0, height: 14 },
  arrow: { position: 'absolute', left: 2 },
  sortable: { cursor: 'pointer' },
  bold: { fontFamily: fonts.sansBold },
  grow: { flex: 1, minWidth: TITLE_MIN },
  td: { paddingVertical: spacing.sm, justifyContent: 'center' },
  titleCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingRight: spacing.lg,
  },
  titleText: { flex: 1, minWidth: 0, gap: 2 },
  titleLink: { fontFamily: fonts.sansBold },
  menu: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  pageButton: {
    minHeight: 34,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
