import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { periodDays, type CalendarItem, type Period } from '@/domain/calendar';
import type { IsoDate, WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { CalendarEntryRow } from './CalendarEntryRow';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Props = {
  period: Period;
  byDate: ReadonlyMap<IsoDate, CalendarItem[]>;
  bars: ReadonlyMap<IsoDate, WorkType[]>;
  today: IsoDate;
};

/**
 * 07-1 주간 — 일~토 7줄. 날짜 칸과 기간 목록을 합쳐 각 줄에 그날 기록을 바로 나열.
 * 기록 없는 날은 "기록 없음", 오늘은 테두리 강조.
 */
export function WeekView({ period, byDate, bars, today }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {periodDays(period).map((d, i) => {
        const items = byDate.get(d) ?? [];
        const isToday = d === today;
        const bar = bars.get(d);
        return (
          <View
            key={d}
            accessibilityLabel={isToday ? '오늘' : undefined}
            style={[
              styles.day,
              {
                backgroundColor: colors.card,
                borderColor: isToday ? colors.primary : colors.border,
                borderWidth: isToday ? 1.5 : StyleSheet.hairlineWidth,
              },
            ]}>
            {bar?.length ? (
              <View style={styles.bars}>
                {bar.map((t) => (
                  <View key={t} style={[styles.bar, { backgroundColor: colors[t] }]} />
                ))}
              </View>
            ) : null}
            <View style={styles.dayHead}>
              <Text variant="small" color="textSecondary">
                {WEEKDAYS[i]}
              </Text>
              <Text variant="heading">{Number(d.slice(8, 10))}</Text>
            </View>
            <View style={styles.entries}>
              {items.length ? (
                items.map((it) => <CalendarEntryRow key={it.recordId} item={it} coverWidth={34} />)
              ) : (
                <Text variant="caption" color="textDisabled" style={styles.empty}>
                  기록 없음
                </Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  day: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  dayHead: { width: 28, alignItems: 'center' },
  entries: { flex: 1, gap: spacing.xs, justifyContent: 'center', minHeight: 40 },
  empty: { paddingVertical: spacing.xs },
  bars: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row' },
  bar: { width: 3 },
});
