import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AddButton } from '@/components/AddButton';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import {
  calendarEntries,
  countByType,
  dayKinds,
  periodOf,
  type CalendarItem,
} from '@/domain/calendar';
import { dailyIndex, inProgressFirst, nextRandomIndex } from '@/domain/stats';
import type { WorkListItem } from '@/domain/workList';
import { openRecords } from '@/features/records/openRecords';
import { ReviewFeedCard } from '@/features/review/ReviewCard';
import { today as todayIso } from '@/lib/date';
import { useCalendarItems } from '@/queries/calendar';
import { useAllQuotes, useAllReviews } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { HomeEmpty } from './HomeEmpty';
import { InProgressCards } from './InProgressCards';
import { MonthCircles } from './MonthCircles';
import { SectionHeader } from './SectionHeader';
import { TodayQuote } from './TodayQuote';

const NO_ITEMS: readonly CalendarItem[] = [];

/**
 * 02 홈 — 지금 읽는 중·보는 중 / 이번 달 기록(날짜 원 달력) / 오늘의 문장 / 최근 리뷰 3개 / + 버튼.
 * 기록이 하나도 없으면 23 첫 가입 빈 상태. 올해 목표 진행률은 목표 기능(Phase 2)과 함께.
 */
export function HomeScreen() {
  const today = todayIso();
  const list = useWorkList();

  if (list.isPending) {
    return (
      <Screen>
        <ActivityIndicator style={styles.loading} />
      </Screen>
    );
  }
  if (list.error && !list.data) {
    return (
      <Screen>
        <Text variant="title">홈</Text>
        <Text variant="body" color="textSecondary">
          기록을 불러오지 못했어요.
        </Text>
        <Button label="다시 시도" variant="secondary" onPress={() => list.refetch()} />
      </Screen>
    );
  }
  if (!list.data?.length) {
    return (
      <Screen scroll>
        <Text variant="title">홈</Text>
        <HomeEmpty />
      </Screen>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen scroll contentStyle={styles.content}>
        <Text variant="title">홈</Text>
        <InProgressSection items={inProgressFirst(list.data)} today={today} />
        <ThisMonthSection today={today} />
        <QuoteSection today={today} />
        <ReviewsSection />
      </Screen>
      <AddButton />
    </View>
  );
}

function InProgressSection({ items, today }: { items: WorkListItem[]; today: string }) {
  return (
    <View style={styles.section}>
      <SectionHeader
        title="지금 읽는 중 · 보는 중"
        count={items.length || undefined}
        link={items.length ? '전체 보기' : undefined}
        onLink={() => openRecords({ mode: 'list', status: 'in_progress' })}
      />
      {items.length ? (
        <InProgressCards items={items} today={today} />
      ) : (
        <Text variant="caption" color="textSecondary">
          지금 읽거나 보는 작품이 없어요. 작품 상세에서 {'‘읽는 중 · 보는 중’'}으로 바꾸면 여기에
          보여요.
        </Text>
      )}
    </View>
  );
}

function ThisMonthSection({ today }: { today: string }) {
  const { colors } = useTheme();
  const period = periodOf('month', today);
  const query = useCalendarItems(period.from, period.to);
  const items = query.data ?? NO_ITEMS;
  const { kinds, counts } = useMemo(() => {
    const entries = calendarEntries(items, period.from, period.to);
    return { kinds: dayKinds(entries), counts: countByType(entries.map((e) => e.record)) };
  }, [items, period.from, period.to]);
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const goCalendar = () => openRecords({ mode: 'calendar' });

  return (
    <View style={styles.section}>
      <SectionHeader title={`${month}월 기록`} link="캘린더 보기" onLink={goCalendar} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${month}월 기록. 영화 ${counts.movie}편, 책 ${counts.book}권`}
        accessibilityHint="캘린더로 가요"
        onPress={goCalendar}
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.counts}>
          <Count label="영화" value={counts.movie} unit="편" color={colors.movie} />
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Count label="책" value={counts.book} unit="권" color={colors.book} />
        </View>
        <MonthCircles year={year} month={month} kinds={kinds} today={today} />
      </Pressable>
    </View>
  );
}

function Count({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
}) {
  return (
    <View style={styles.count}>
      <View style={styles.countHead}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="caption" color="textSecondary">
          {label}
        </Text>
      </View>
      <Text variant="title">
        {value}
        <Text variant="body" color="textSecondary">
          {` ${unit}`}
        </Text>
      </Text>
    </View>
  );
}

function QuoteSection({ today }: { today: string }) {
  const quotes = useAllQuotes();
  const data = quotes.data;
  const count = data?.length ?? 0;
  // 기본은 그날의 카드. 탭으로 고른 카드는 같은 날·같은 개수일 때만 유지
  const key = `${today}:${count}`;
  const [tapped, setTapped] = useState<{ key: string; index: number } | null>(null);
  const index = tapped?.key === key ? tapped.index : dailyIndex(today, count);
  const quote = data && index >= 0 ? data[index] : undefined;
  if (!quote) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="오늘의 문장" link="모아보기" onLink={() => router.push('/quotes')} />
      <TodayQuote
        quote={quote}
        onNext={() => setTapped({ key, index: nextRandomIndex(index, count) })}
      />
    </View>
  );
}

function ReviewsSection() {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, 3) ?? [];
  if (!recent.length) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="최근 리뷰" link="전체 보기" onLink={() => router.push('/reviews')} />
      {recent.map((r) => (
        <ReviewFeedCard key={r.id} item={r} onPress={() => router.push(`/work/${r.work.id}`)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: spacing.xxxl },
  // + 버튼에 마지막 카드가 가리지 않게
  content: { paddingBottom: 96, gap: spacing.xl },
  section: { gap: spacing.md },
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  counts: { flexDirection: 'row', alignItems: 'center' },
  count: { flex: 1, gap: spacing.xxs },
  countHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: spacing.lg },
});
