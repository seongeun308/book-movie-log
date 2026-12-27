import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AddButton } from '@/components/AddButton';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { inProgressFirst } from '@/domain/stats';
import type { WorkListItem } from '@/domain/workList';
import { GoalBar } from '@/features/goals/GoalBars';
import { HomeSearch } from '@/features/search/HomeSearch';
import { openGoals } from '@/features/goals/openGoals';
import { openRecords } from '@/features/records/openRecords';
import { ReviewFeedCard } from '@/features/review/ReviewCard';
import { today as todayIso } from '@/lib/date';
import { useGoalProgress } from '@/queries/goals';
import { useAllReviews } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, shadow, spacing } from '@/theme/tokens';

import { HomeEmpty } from './HomeEmpty';
import { InProgressCards } from './InProgressCards';
import { MonthCircles } from './MonthCircles';
import { SectionHeader } from './SectionHeader';
import { TodayQuote } from './TodayQuote';
import { useThisMonth, useTodayQuote } from './useHomeModel';

/**
 * 02 홈 — 지금 읽는 중·보는 중 / 이번 달 기록(날짜 원 달력) / 오늘의 문장 / 최근 리뷰 3개 / + 버튼.
 * 이번 달 기록 카드 아래에 올해 목표 진행률(목표가 있을 때). 기록이 하나도 없으면 23 첫 가입 빈 상태.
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
      <Screen scroll keyboardShouldPersistTaps="handled">
        <Text variant="title">홈</Text>
        <HomeSearch />
        <HomeEmpty />
      </Screen>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen scroll keyboardShouldPersistTaps="handled" contentStyle={styles.content}>
        <Text variant="title">홈</Text>
        <HomeSearch />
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
  const { kinds, counts, year, month } = useThisMonth(today);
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
      <YearGoals today={today} />
    </View>
  );
}

/** 올해 목표 진행률 — 목표가 없으면 그리지 않음 (정하기는 MY · 시작 가이드) */
function YearGoals({ today }: { today: string }) {
  const { colors } = useTheme();
  const year = Number(today.slice(0, 4));
  const { progress, hasGoal } = useGoalProgress(year);
  if (!hasGoal) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="올해 목표를 고쳐요"
      onPress={openGoals}
      style={[styles.card, styles.goals, { backgroundColor: colors.card }]}>
      <Text variant="caption" color="textSecondary">
        {year}년 목표
      </Text>
      {progress
        .filter((p) => p.target !== null)
        .map((p) => (
          <GoalBar key={p.type} item={p} today={today} year={year} />
        ))}
    </Pressable>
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
  const { quote, next } = useTodayQuote(today);
  if (!quote) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="오늘의 문장" link="모아보기" onLink={() => router.push('/quotes')} />
      <TodayQuote quote={quote} onNext={next} />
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
  // 웹 홈의 목표 현황 카드와 같이 테두리 대신 옅은 그림자
  goals: { gap: spacing.sm, borderWidth: 0, boxShadow: shadow.card },
  counts: { flexDirection: 'row', alignItems: 'center' },
  count: { flex: 1, gap: spacing.xxs },
  countHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginHorizontal: spacing.lg },
});
