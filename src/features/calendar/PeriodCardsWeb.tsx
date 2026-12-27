import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover, COVER_ASPECT } from '@/components/Cover';
import { Rail } from '@/components/Rail';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import { TextButton } from '@/components/TextButton';
import { TextTabs } from '@/components/TextTabs';
import {
  countByType,
  type CalendarEntry,
  type CalendarItem,
  type TypeFilter,
} from '@/domain/calendar';
import { formatDotDate, formatMonthDay } from '@/domain/detail';
import { genreName } from '@/domain/genre';
import { balancedColumns, gridColumns } from '@/domain/layout';
import { formatRating } from '@/domain/rating';
import type { IsoDate } from '@/domain/types';
import {
  activeFilterCount,
  collectPeople,
  EMPTY_FILTER,
  filterChips,
  matchesFilter,
  removeChip,
  type ListFilter,
  type WorkListItem,
} from '@/domain/workList';
import { FilterModal } from '@/features/list/FilterModal';
import { FilterButton } from '@/features/list/FilterButton';
import { openStatusModal } from '@/features/records/openStatusModal';
import type { WebPressState } from '@/lib/responsive';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** 한 열에 놓는 작품 수 */
const ROWS = 3;
const COVER_WIDTH = 72;
const COLUMN_MIN = 280;
const COLUMN_GAP = spacing.xl;

const TYPE_OPTIONS = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: TypeFilter; label: string }[];

const NO_WORKS: readonly WorkListItem[] = [];

type Props = {
  /** "12월" — 제목 "12월에 본 것 · 읽은 것" */
  periodName: string;
  entries: readonly CalendarEntry<CalendarItem>[];
  /** 달력에서 누른 날 — 있으면 그날만 */
  selected: IsoDate | null;
  onClearSelected: () => void;
  typeFilter: TypeFilter;
  onTypeFilter: (t: TypeFilter) => void;
};

/**
 * W2 아래 "N월에 본 것 · 읽은 것" — 전체/영화/책 · 필터(16, 기간 제외) · 날짜 칸 선택으로 거른 목록(한 열에 셋씩, 옆으로 넘김).
 * 필터는 작품 단위 조건(08 과 같은 domain matchesFilter)을 그 작품의 회차들에 적용.
 * 상태 배지를 누르면 W11 (iOS 의 행 밀기 대신).
 */
export function PeriodCardsWeb({
  periodName,
  entries,
  selected,
  onClearSelected,
  typeFilter,
  onTypeFilter,
}: Props) {
  const { colors } = useTheme();
  const [filter, setFilter] = useState<ListFilter>(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const workList = useWorkList();
  const works = workList.data ?? NO_WORKS;
  const workById = useMemo(() => new Map(works.map((w) => [w.workId, w])), [works]);
  const people = useMemo(() => collectPeople(works), [works]);

  // 머리의 기간·날짜 칸으로 거른 회차 → 종류 → 필터
  const onDay = useMemo(
    () => entries.filter((e) => !selected || e.date === selected),
    [entries, selected],
  );
  const base = useMemo(
    () => onDay.filter((e) => typeFilter === 'all' || e.record.type === typeFilter),
    [onDay, typeFilter],
  );
  const applyTo = useCallback(
    (list: typeof onDay, f: ListFilter) => {
      if (!activeFilterCount(f)) return list;
      return list.filter((e) => {
        const w = workById.get(e.record.workId);
        return !!w && matchesFilter(w, f);
      });
    },
    [workById],
  );
  const apply = useCallback((f: ListFilter) => applyTo(base, f), [applyTo, base]);
  // 종류 옆 개수 — 날짜 · 필터까지 거른 수
  const types = useMemo(() => {
    const c = countByType(applyTo(onDay, filter).map((e) => e.record));
    return TYPE_OPTIONS.map((o) => ({
      ...o,
      count: o.value === 'all' ? c.movie + c.book : c[o.value],
    }));
  }, [applyTo, onDay, filter]);
  // 기간 목록은 최근 날짜가 위로
  const shown = useMemo(() => [...apply(filter)].reverse(), [apply, filter]);
  const countFor = useCallback((f: ListFilter) => apply(f).length, [apply]);
  const chips = filterChips(filter, genreName);

  const title = selected
    ? `${formatMonthDay(selected)}에 본 것 · 읽은 것`
    : `${periodName}에 본 것 · 읽은 것`;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.flex} />
        <TextTabs label="종류" options={types} value={typeFilter} onChange={onTypeFilter} />
        <FilterButton plain count={activeFilterCount(filter)} onPress={() => setFilterOpen(true)} />
      </View>
      {selected || chips.length ? (
        <View style={styles.chips}>
          {selected ? (
            <TextButton
              strong
              label={`${formatMonthDay(selected)} ✕`}
              accessibilityLabel={`${formatMonthDay(selected)} 고르기 풀기`}
              onPress={onClearSelected}
            />
          ) : null}
          {chips.map((c) => (
            <TextButton
              key={c.key}
              strong
              label={`${c.label} ✕`}
              accessibilityLabel={`${c.label} 조건 지우기`}
              onPress={() => setFilter((f) => removeChip(f, c.key))}
            />
          ))}
        </View>
      ) : null}

      {shown.length ? (
        // 기간 · 조건이 바뀌면 다시 첫 열부터
        <EntryRail
          key={JSON.stringify([periodName, selected, typeFilter, filter])}
          label={title}
          entries={shown}
        />
      ) : (
        <View style={[styles.empty, { borderColor: colors.border }]}>
          <Text color="textSecondary">
            {base.length
              ? '조건에 맞는 기록이 없어요.'
              : selected
                ? '이날은 기록이 없어요.'
                : `${periodName}에는 캘린더에 표시할 기록이 없어요.`}
          </Text>
        </View>
      )}

      <FilterModal
        visible={filterOpen}
        value={filter}
        people={people}
        countFor={countFor}
        showPeriod={false}
        onClose={() => setFilterOpen(false)}
        onApply={(f) => {
          setFilter(f);
          setFilterOpen(false);
        }}
      />
    </View>
  );
}

/** 상자 없이 표지와 글만 — 적으면 폭 전체에 고르게, 많으면 한 열에 세 작품씩 채워 옆으로 넘김 */
function EntryRail({
  label,
  entries,
}: {
  label: string;
  entries: readonly CalendarEntry<CalendarItem>[];
}) {
  const [width, setWidth] = useState(0);
  const fit = gridColumns(width, COLUMN_MIN, COLUMN_GAP, 3);
  const columns = balancedColumns(entries, fit, ROWS);
  const across = Math.min(fit, columns.length);
  // 한 열만 들어가는 좁은 창에서는 다음 열이 살짝 보이게
  const peek = fit === 1 && columns.length > 1 ? spacing.xxl : 0;
  const columnWidth = (width - COLUMN_GAP * (across - 1)) / across - peek;
  const rows = Math.max(...columns.map((c) => c.length));
  const height = rows * COVER_WIDTH * COVER_ASPECT + (rows - 1) * spacing.sm;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ width: '100%', minHeight: height }}>
      {width > 0 ? (
        <Rail label={label} itemWidth={columnWidth} gap={COLUMN_GAP} coverHeight={height}>
          {columns.map((column) => (
            <View key={column[0].record.recordId} style={[styles.column, { width: columnWidth }]}>
              {column.map((e) => (
                <EntryCard key={e.record.recordId} item={e.record} date={e.date} />
              ))}
            </View>
          ))}
        </Rail>
      ) : null}
    </View>
  );
}

const EntryCard = memo(function EntryCard({ item, date }: { item: CalendarItem; date: IsoDate }) {
  const { colors } = useTheme();
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${item.title} 상세`}
        onPress={() => router.push(`/work/${item.workId}`)}
        style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.8 : 1 })}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={COVER_WIDTH}
          fallbackColor={item.palette?.[0]}
        />
      </Pressable>
      <View style={styles.cardBody}>
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push(`/work/${item.workId}`)}
          style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.7 : 1 })}>
          <Text variant="bodyMedium" numberOfLines={1}>
            {item.title}
          </Text>
        </Pressable>
        {item.creators.length ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {item.creators.join(', ')}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title} 상태 · 날짜 바꾸기`}
            onPress={() => openStatusModal(item)}
            style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.75 : 1 })}>
            <StatusBadge type={item.type} status={item.status} round={item.round} />
          </Pressable>
          <Text variant="caption" color="textSecondary">
            {formatDotDate(date)}
          </Text>
          {item.rating != null ? (
            <Text variant="caption" style={{ color: colors.star }}>
              ★ <Text variant="caption">{formatRating(item.rating)}</Text>
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.xl, flexWrap: 'wrap' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl },
  column: { gap: spacing.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  cardBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
