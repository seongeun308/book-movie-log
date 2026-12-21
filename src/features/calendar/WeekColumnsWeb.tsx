import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import { periodDays, type CalendarItem, type Period } from '@/domain/calendar';
import { formatRating } from '@/domain/rating';
import type { IsoDate, WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { openStatusModal } from '@/features/records/openStatusModal';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

type Props = {
  period: Period;
  byDate: ReadonlyMap<IsoDate, CalendarItem[]>;
  bars: ReadonlyMap<IsoDate, WorkType[]>;
  today: IsoDate;
};

/**
 * 07-1 주간 (웹) — 일~토를 7열로 나란히, 열마다 그날 기록(표지 · 제목 · 상태 · 평점)을 바로 나열.
 * 기록 없는 날은 "기록 없음", 오늘은 테두리 강조. 상태 배지를 누르면 W11.
 */
export function WeekColumnsWeb({ period, byDate, bars, today }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {periodDays(period).map((d, i) => {
        const items = byDate.get(d) ?? [];
        const isToday = d === today;
        const bar = bars.get(d);
        return (
          <View
            key={d}
            accessibilityLabel={isToday ? '오늘' : undefined}
            style={[
              styles.col,
              {
                backgroundColor: colors.card,
                borderColor: isToday ? colors.primary : colors.border,
                borderWidth: isToday ? 2 : 1,
              },
            ]}>
            {bar?.length ? (
              <View style={styles.bars} accessibilityLabel="읽는 중 기간">
                {bar.map((t) => (
                  <View key={t} style={[styles.bar, { backgroundColor: colors[t] }]} />
                ))}
              </View>
            ) : null}
            <View style={styles.head}>
              <Text variant="caption" color="textSecondary">
                {WEEKDAYS[i]}
              </Text>
              <Text variant="heading" color={d > today ? 'textDisabled' : 'text'}>
                {Number(d.slice(8, 10))}
              </Text>
            </View>
            {items.length ? (
              items.map((it) => <WeekEntry key={it.recordId} item={it} />)
            ) : (
              <Text variant="small" color="textDisabled" style={styles.empty}>
                기록 없음
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function WeekEntry({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  return (
    <View style={styles.entry}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${item.title} 상세`}
        onPress={() => router.push(`/work/${item.workId}`)}
        style={({ hovered }: WebPressState) => [styles.entryLink, { opacity: hovered ? 0.75 : 1 }]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={56}
          fallbackColor={item.palette?.[0]}
        />
        <Text variant="caption" numberOfLines={2} style={styles.title}>
          {item.title}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title} 상태 · 날짜 바꾸기`}
        onPress={() => openStatusModal({ ...item })}
        style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.75 : 1 })}>
        <StatusBadge type={item.type} status={item.status} round={item.round} />
      </Pressable>
      {item.rating != null ? (
        <Text variant="small" style={{ color: colors.star }}>
          ★ <Text variant="small">{formatRating(item.rating)}</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' },
  col: {
    flex: 1,
    minWidth: 0,
    minHeight: 220,
    padding: spacing.sm,
    gap: spacing.md,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  empty: { paddingTop: spacing.sm },
  entry: { gap: spacing.xs, alignItems: 'flex-start' },
  entryLink: { gap: spacing.xs, alignSelf: 'stretch' },
  title: { fontFamily: fonts.sansBold },
  bars: { position: 'absolute', left: 0, right: 0, top: 0, gap: 1 },
  bar: { height: 3 },
});
