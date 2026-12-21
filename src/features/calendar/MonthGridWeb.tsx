import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { cellPreview, leadingBlanks, monthDays, type CalendarItem } from '@/domain/calendar';
import type { IsoDate, WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** SCREENS W2 — 칸 높이 128px */
const CELL_HEIGHT = 128;
/** 칸 하나에 표지·제목 줄 최대 개수, 넘치면 "+N" */
const MAX_ROWS = 3;

type Props = {
  year: number;
  month: number;
  byDate: ReadonlyMap<IsoDate, CalendarItem[]>;
  bars: ReadonlyMap<IsoDate, WorkType[]>;
  today: IsoDate;
  selected: IsoDate | null;
  onSelect: (date: IsoDate) => void;
};

/**
 * W2 월간 달력 (웹) — 본문 폭 전체 7열, 칸 높이 128px.
 * 칸마다 표지 썸네일 + 제목 줄(왼쪽 영화/책 색 띠) 최대 3개 + "+N", 오늘은 검은 숫자 배지.
 * 칸을 누르면 아래 목록이 그날로 (다시 누르면 달 전체). 노출 규칙은 07 과 같음(v_calendar_entries).
 */
export function MonthGridWeb({ year, month, byDate, bars, today, selected, onSelect }: Props) {
  const { colors } = useTheme();
  const days = monthDays(year, month);
  const cells: (IsoDate | null)[] = [
    ...Array<null>(leadingBlanks(year, month)).fill(null),
    ...days,
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <View
      aria-label={`${year}년 ${month}월`}
      style={[styles.grid, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={[styles.row, { borderBottomColor: colors.border }, styles.headRow]}>
        {WEEKDAYS.map((w) => (
          <Text key={w} variant="caption" color="textSecondary" style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View
          key={r}
          style={[
            styles.row,
            r < cells.length / 7 - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
          ]}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => (
            <View
              key={d ?? `b${r}-${i}`}
              style={[
                styles.col,
                i < 6 && { borderRightWidth: 1, borderRightColor: colors.border },
              ]}>
              {d ? (
                <DayCell
                  date={d}
                  items={byDate.get(d)}
                  bar={bars.get(d)}
                  isToday={d === today}
                  isSelected={d === selected}
                  isFuture={d > today}
                  onSelect={onSelect}
                />
              ) : (
                <View style={[styles.blank, { backgroundColor: colors.background }]} />
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

type CellProps = {
  date: IsoDate;
  items: CalendarItem[] | undefined;
  bar: WorkType[] | undefined;
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  onSelect: (date: IsoDate) => void;
};

const DayCell = memo(function DayCell({
  date,
  items,
  bar,
  isToday,
  isSelected,
  isFuture,
  onSelect,
}: CellProps) {
  const { colors } = useTheme();
  const { shown, more } = cellPreview(items ?? [], MAX_ROWS);
  const day = Number(date.slice(8, 10));
  const label = `${Number(date.slice(5, 7))}월 ${day}일${items?.length ? `, 기록 ${items.length}개` : ''}${isToday ? ', 오늘' : ''}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onSelect(date)}
      style={({ hovered }: WebPressState) => [
        styles.cell,
        {
          backgroundColor: isSelected
            ? colors.surface
            : hovered
              ? colors.background
              : 'transparent',
        },
        isSelected && { boxShadow: `inset 0 0 0 2px ${colors.primary}` },
      ]}>
      <View style={styles.cellHead}>
        <View style={[styles.dayBadge, isToday && { backgroundColor: colors.primary }]}>
          <Text
            variant="caption"
            color={isToday ? 'onPrimary' : isFuture ? 'textDisabled' : 'text'}
            style={isToday && styles.bold}>
            {day}
          </Text>
        </View>
        {more ? (
          <Text variant="small" color="textSecondary">
            +{more}
          </Text>
        ) : null}
      </View>
      <View style={styles.entries}>
        {shown.map((it) => (
          <View key={it.recordId} style={styles.entry}>
            <View style={[styles.strip, { backgroundColor: colors[it.type] }]} />
            <Cover
              uri={it.coverUrl}
              cacheKey={it.coverCacheKey}
              title={it.title}
              type={it.type}
              width={18}
              fallbackColor={it.palette?.[0]}
            />
            <Text variant="small" numberOfLines={1} style={styles.title}>
              {it.title}
            </Text>
          </View>
        ))}
      </View>
      {bar?.length ? (
        <View style={styles.bars} accessibilityLabel="읽는 중 기간">
          {bar.map((t) => (
            <View key={t} style={[styles.bar, { backgroundColor: colors[t] }]} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  headRow: { borderBottomWidth: 1 },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: spacing.sm },
  col: { flex: 1, minWidth: 0 },
  blank: { height: CELL_HEIGHT },
  cell: {
    height: CELL_HEIGHT,
    padding: spacing.xs,
    gap: spacing.xxs,
    overflow: 'hidden',
    cursor: 'pointer',
  },
  cellHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bold: { fontFamily: fonts.sansBold },
  entries: { gap: 3 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  strip: { width: 3, alignSelf: 'stretch', borderRadius: radius.pill },
  title: { flex: 1, minWidth: 0 },
  bars: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 1 },
  bar: { height: 3 },
});
