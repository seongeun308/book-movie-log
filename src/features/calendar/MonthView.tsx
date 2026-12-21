import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { cellPreview, leadingBlanks, monthDays, type CalendarItem } from '@/domain/calendar';
import type { IsoDate, WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const GUTTER = spacing.lg;

type Props = {
  year: number;
  month: number;
  byDate: ReadonlyMap<IsoDate, CalendarItem[]>;
  /** '읽는 중 기간 막대' — 막대가 지나가는 날짜 → 종류 */
  bars: ReadonlyMap<IsoDate, WorkType[]>;
  today: IsoDate;
  selected: IsoDate | null;
  onSelect: (date: IsoDate) => void;
};

/** 07 월간 — 일요일 시작 격자. 날짜 칸에 썸네일 최대 2개 + "+N", 썸네일 아래 영화/책 색 띠 */
export function MonthView({ year, month, byDate, bars, today, selected, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const cellWidth = Math.floor((width - GUTTER * 2) / 7);
  const days = monthDays(year, month);
  const blanks = leadingBlanks(year, month);
  const cells: (IsoDate | null)[] = [...Array<null>(blanks).fill(null), ...days];
  while (cells.length % 7) cells.push(null);

  return (
    <View>
      <View style={styles.row}>
        {WEEKDAYS.map((w, i) => (
          <Text
            key={w}
            variant="small"
            color="textSecondary"
            style={[styles.weekday, { width: cellWidth }]}>
            {w}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.row}>
          {cells
            .slice(r * 7, r * 7 + 7)
            .map((d, i) =>
              d ? (
                <DayCell
                  key={d}
                  date={d}
                  width={cellWidth}
                  items={byDate.get(d)}
                  bar={bars.get(d)}
                  isToday={d === today}
                  isSelected={d === selected}
                  isFuture={d > today}
                  onSelect={onSelect}
                />
              ) : (
                <View key={`b${i}`} style={{ width: cellWidth }} />
              ),
            )}
        </View>
      ))}
    </View>
  );
}

type CellProps = {
  date: IsoDate;
  width: number;
  items: CalendarItem[] | undefined;
  bar: WorkType[] | undefined;
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  onSelect: (date: IsoDate) => void;
};

const DayCell = memo(function DayCell({
  date,
  width,
  items,
  bar,
  isToday,
  isSelected,
  isFuture,
  onSelect,
}: CellProps) {
  const { colors } = useTheme();
  const { shown, more } = cellPreview(items ?? []);
  const thumb = Math.floor((width - 8) / 2);
  const day = Number(date.slice(8, 10));
  const label = items?.length
    ? `${Number(date.slice(5, 7))}월 ${day}일, 기록 ${items.length}개`
    : `${Number(date.slice(5, 7))}월 ${day}일`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={() => onSelect(date)}
      style={[
        styles.cell,
        { width },
        isSelected && { backgroundColor: colors.surface, borderRadius: radius.button - 4 },
      ]}>
      <View style={[styles.dayBadge, isToday && { backgroundColor: colors.primary }]}>
        <Text
          variant="small"
          color={isToday ? 'onPrimary' : isFuture ? 'textDisabled' : 'text'}
          style={isToday && styles.bold}>
          {day}
        </Text>
      </View>
      <View style={styles.thumbs}>
        {shown.map((it) => (
          <View key={it.recordId} style={{ width: thumb }}>
            <Cover
              uri={it.coverUrl}
              cacheKey={it.coverCacheKey}
              title={it.title}
              type={it.type}
              width={thumb}
              fallbackColor={it.palette?.[0]}
            />
            <View style={[styles.strip, { backgroundColor: colors[it.type] }]} />
          </View>
        ))}
      </View>
      {more ? (
        <Text variant="small" color="textSecondary" style={styles.more}>
          +{more}
        </Text>
      ) : null}
      {bar?.length ? (
        <View style={styles.bars}>
          {bar.map((t) => (
            <View key={t} style={[styles.bar, { backgroundColor: colors[t] }]} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  weekday: { textAlign: 'center', paddingVertical: spacing.xs },
  cell: { minHeight: 86, alignItems: 'center', paddingTop: 2, paddingBottom: 6, gap: 3 },
  dayBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bold: { fontFamily: fonts.sansBold },
  thumbs: { flexDirection: 'row', gap: 2 },
  strip: { height: 3, borderRadius: radius.pill, marginTop: 2 },
  more: { fontSize: 10, lineHeight: 12 },
  bars: { position: 'absolute', left: 0, right: 0, bottom: 1, gap: 1 },
  bar: { height: 3 },
});
