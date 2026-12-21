import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import type { CalendarItem } from '@/domain/calendar';
import { formatRating } from '@/domain/rating';
import type { IsoDate } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

type Props = {
  item: CalendarItem;
  /** 기간 목록에서는 날짜를 보여 주고, 주간 줄 안에서는 생략 */
  date?: IsoDate;
  coverWidth?: number;
};

/** 기간 목록·주간 줄의 회차 한 행 — 표지 · 제목 · 감독/작가 · 상태(회차) · 그 회차 평점 · 날짜 */
export const CalendarEntryRow = memo(function CalendarEntryRow({
  item,
  date,
  coverWidth = 40,
}: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/work/${item.workId}`)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <Cover
        uri={item.coverUrl}
        cacheKey={item.coverCacheKey}
        title={item.title}
        type={item.type}
        width={coverWidth}
        fallbackColor={item.palette?.[0]}
      />
      <View style={styles.body}>
        <Text variant="body" numberOfLines={1} style={styles.title}>
          {item.title}
        </Text>
        {item.creators.length ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {item.creators.join(', ')}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <StatusBadge type={item.type} status={item.status} round={item.round} />
          {item.rating != null ? (
            <Text variant="caption" style={{ color: colors.star }}>
              ★ <Text variant="caption">{formatRating(item.rating)}</Text>
            </Text>
          ) : null}
        </View>
      </View>
      {date ? (
        <Text variant="caption" color="textSecondary">
          {`${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`}
        </Text>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.sansBold },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
});
