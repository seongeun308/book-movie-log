import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { Cover } from '@/components/Cover';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  countByType,
  dayKinds,
  recordedDayCount,
  topRated,
  type CalendarEntry,
  type CalendarItem,
  type TypeFilter,
} from '@/domain/calendar';
import { formatRating } from '@/domain/rating';
import { useIsWideWeb, type WebPressState } from '@/lib/responsive';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { kindFill } from './kindStyle';

const DOT = 12;

const TYPE_OPTIONS = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: TypeFilter; label: string }[];

type Props = {
  year: number;
  /** 그해 캘린더 회차 (종류 필터 전) */
  entries: readonly CalendarEntry<CalendarItem>[];
  typeFilter: TypeFilter;
  onTypeFilter: (t: TypeFilter) => void;
  onOpenMonth: (month: number) => void;
  onOpenList: () => void;
};

/**
 * 07-2 연간 (웹) — 1~12월 한 줄씩 날짜 점(일자 위치 고정) + 그달 영화·책 수, 줄을 누르면 그 달 월간.
 * 전체/영화/책 토글은 점·개수·Top 5 에 함께 적용. 아래 Top 5 를 한 줄 카드로,
 * "N년 기록 전체 보기 →"는 W17 리스트를 그해·그 범위 필터로 엶.
 */
export function YearWeb({
  year,
  entries,
  typeFilter,
  onTypeFilter,
  onOpenMonth,
  onOpenList,
}: Props) {
  const { colors } = useTheme();
  // 좁은 창: 점을 07-2 크기로 줄이고 달별 개수는 뺌
  const wide = useIsWideWeb();
  const dot = wide ? styles.dot : styles.dotSmall;
  const typed = useMemo(
    () => (typeFilter === 'all' ? entries : entries.filter((e) => e.record.type === typeFilter)),
    [entries, typeFilter],
  );
  const kinds = useMemo(() => dayKinds(typed), [typed]);
  const byMonth = useMemo(() => {
    const out = Array.from({ length: 12 }, () => [] as CalendarItem[]);
    for (const e of typed) out[Number(e.date.slice(5, 7)) - 1].push(e.record);
    return out;
  }, [typed]);
  // Top 5 는 대표 평점(최신 회차, 결정 #8) — 07-2 와 같은 규칙
  const workList = useWorkList();
  const top = useMemo(() => {
    if (!workList.data) return [];
    const rating = new Map(workList.data.map((w) => [w.workId, w.rating]));
    return topRated(typed, (id) => rating.get(id));
  }, [typed, workList.data]);
  const counts = countByType(typed.map((e) => e.record));
  const topLabel = typeFilter === 'movie' ? '영화' : typeFilter === 'book' ? '책' : '영화/책';

  return (
    <View style={styles.root}>
      <View style={styles.sectionHead}>
        <Text variant="heading" style={styles.flex}>
          기록한 날 · {recordedDayCount(typed)}일
          <Text color="textSecondary">
            {'  '}영화 {counts.movie} · 책 {counts.book}
          </Text>
        </Text>
        <View style={styles.types}>
          <Segmented options={TYPE_OPTIONS} value={typeFilter} onChange={onTypeFilter} />
        </View>
      </View>

      <View style={[styles.months, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {byMonth.map((items, i) => {
          const month = i + 1;
          const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
          const c = countByType(items);
          return (
            <Pressable
              key={month}
              accessibilityRole="button"
              accessibilityLabel={`${month}월 월간 보기, 영화 ${c.movie} 책 ${c.book}`}
              onPress={() => onOpenMonth(month)}
              style={({ hovered }: WebPressState) => [
                styles.monthRow,
                { backgroundColor: hovered ? colors.surface : 'transparent' },
              ]}>
              <Text variant="bodyMedium" style={styles.monthLabel}>
                {month}월
              </Text>
              <View style={styles.dots}>
                {Array.from({ length: 31 }, (_, d) => {
                  if (d >= days) return <View key={d} style={dot} />;
                  const date = `${year}-${String(month).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
                  const fill = kindFill(kinds.get(date) ?? null, colors) ?? {
                    backgroundColor: colors.surface,
                  };
                  return <View key={d} style={[dot, fill]} />;
                })}
              </View>
              {wide ? (
                <Text variant="caption" color="textSecondary" style={styles.monthCount}>
                  {items.length ? `영화 ${c.movie} · 책 ${c.book}` : '—'}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text variant="heading">올해 높게 평가한 작품({topLabel})</Text>
        {top.length ? (
          <CardGrid minItemWidth={180} maxColumns={5}>
            {top.map(({ item, rating }, i) => (
              <Pressable
                key={item.workId}
                accessibilityRole="link"
                accessibilityLabel={`${i + 1}위 ${item.title}, 평점 ${formatRating(rating)}`}
                onPress={() => router.push(`/work/${item.workId}`)}
                style={({ hovered }: WebPressState) => [
                  styles.topCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: hovered ? colors.borderStrong : colors.border,
                  },
                ]}>
                <Text variant="heading" color="textSecondary">
                  {i + 1}
                </Text>
                <Cover
                  uri={item.coverUrl}
                  cacheKey={item.coverCacheKey}
                  title={item.title}
                  type={item.type}
                  width={64}
                  fallbackColor={item.palette?.[0]}
                />
                <View style={styles.topBody}>
                  <Text variant="bodyMedium" numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.creators.length ? (
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>
                      {item.creators.join(', ')}
                    </Text>
                  ) : null}
                  <Text variant="caption" style={{ color: colors.star }}>
                    ★ <Text variant="caption">{formatRating(rating)}</Text>
                  </Text>
                </View>
              </Pressable>
            ))}
          </CardGrid>
        ) : (
          <Text variant="caption" color="textSecondary">
            평점을 남긴 작품이 아직 없어요.
          </Text>
        )}
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={onOpenList}
        style={({ hovered }: WebPressState) => [
          styles.listLink,
          {
            backgroundColor: hovered ? colors.surface : colors.card,
            borderColor: colors.border,
          },
        ]}>
        <Text variant="bodyMedium">{year}년 기록 전체 보기</Text>
        <SymbolView name="chevron.right" size={18} tintColor={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xxl },
  flex: { flex: 1 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  types: { width: 220 },
  months: { borderWidth: 1, borderRadius: radius.card, paddingVertical: spacing.sm },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 36,
    paddingHorizontal: spacing.lg,
    cursor: 'pointer',
  },
  monthLabel: { width: 36 },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', minWidth: 0 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  dotSmall: { width: 7, height: 7, borderRadius: radius.pill },
  monthCount: { width: 110, textAlign: 'right' },
  section: { gap: spacing.md },
  topCard: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    height: '100%',
  },
  topBody: { gap: 2 },
  listLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
});
