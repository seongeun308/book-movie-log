import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { type CalendarItem, type DayKind } from '@/domain/calendar';
import { formatRating } from '@/domain/rating';
import type { IsoDate } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { kindFill } from './kindStyle';

const DOT = 7;

type Props = {
  year: number;
  kinds: ReadonlyMap<IsoDate, DayKind>;
  top: { item: CalendarItem; rating: number }[];
  /** 'all' 이면 "영화/책", 아니면 그 종류 문구 */
  topLabel: string;
  onOpenMonth: (month: number) => void;
  onOpenList: () => void;
};

/**
 * 07-2 연간(월별 한 줄형) — 1~12월 한 줄씩, 그달 날짜를 7px 점으로(일자 위치가 모든 달에서 같음).
 * 점 색은 홈과 같은 규칙, 기록 없는 날은 옅은 회색. 줄을 누르면 그 달 월간으로.
 * 아래: 올해 높게 평가한 작품 Top 5, "기록 전체 보기" → 08 리스트(연도·범위 필터).
 */
export function YearView({ year, kinds, top, topLabel, onOpenMonth, onOpenList }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.months}>
        {Array.from({ length: 12 }, (_, i) => {
          const month = i + 1;
          const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
          return (
            <Pressable
              key={month}
              accessibilityRole="button"
              accessibilityLabel={`${month}월 월간 보기`}
              onPress={() => onOpenMonth(month)}
              style={({ pressed }) => [styles.monthRow, { opacity: pressed ? 0.6 : 1 }]}>
              <Text variant="caption" color="textSecondary" style={styles.monthLabel}>
                {month}월
              </Text>
              <View style={styles.dots}>
                {Array.from({ length: 31 }, (_, d) => {
                  if (d >= count) return <View key={d} style={styles.dot} />;
                  const date = `${year}-${String(month).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
                  const fill = kindFill(kinds.get(date) ?? null, colors) ?? {
                    backgroundColor: colors.surface,
                  };
                  return <View key={d} style={[styles.dot, fill]} />;
                })}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text variant="heading">올해 높게 평가한 작품({topLabel})</Text>
        {top.length ? (
          top.map(({ item, rating }, i) => (
            <Pressable
              key={item.workId}
              accessibilityRole="button"
              onPress={() => router.push(`/work/${item.workId}`)}
              style={({ pressed }) => [styles.topRow, { opacity: pressed ? 0.7 : 1 }]}>
              <Text variant="heading" color="textSecondary" style={styles.rank}>
                {i + 1}
              </Text>
              <Cover
                uri={item.coverUrl}
                cacheKey={item.coverCacheKey}
                title={item.title}
                type={item.type}
                width={36}
                fallbackColor={item.palette?.[0]}
              />
              <View style={styles.topBody}>
                <Text variant="body" numberOfLines={1} style={styles.bold}>
                  {item.title}
                </Text>
                {item.creators.length ? (
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {item.creators.join(', ')}
                  </Text>
                ) : null}
              </View>
              <Text variant="caption" style={{ color: colors.star }}>
                ★ <Text variant="caption">{formatRating(rating)}</Text>
              </Text>
            </Pressable>
          ))
        ) : (
          <Text variant="caption" color="textSecondary">
            평점을 남긴 작품이 아직 없어요.
          </Text>
        )}
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={onOpenList}
        style={({ pressed }) => [
          styles.listLink,
          { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
        ]}>
        <Text variant="body" style={styles.bold}>
          {year}년 기록 전체 보기 ›
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xl },
  months: { gap: 2 },
  monthRow: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  monthLabel: { width: 34 },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  section: { gap: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 2 },
  rank: { width: 18, textAlign: 'center' },
  topBody: { flex: 1, gap: 2 },
  bold: { fontFamily: fonts.sansBold },
  listLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
