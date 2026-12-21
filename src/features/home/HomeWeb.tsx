import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { Skeleton } from '@/components/Skeleton';
import { EmptyHint } from '@/components/EmptyHint';
import { CardGrid } from '@/components/CardGrid';
import { Cover } from '@/components/Cover';
import { Reveal } from '@/components/motion/Reveal';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { recentDone, monthGreeting } from '@/domain/home';
import { gridColumns } from '@/domain/layout';
import { inProgressFirst } from '@/domain/stats';
import type { WorkListItem } from '@/domain/workList';
import { GoalBar } from '@/features/goals/GoalBars';
import { HomeSearch } from '@/features/search/HomeSearch';
import { openGoals } from '@/features/goals/openGoals';
import { openRecords } from '@/features/records/openRecords';
import { ReviewFeedCard } from '@/features/review/ReviewCard';
import { today as todayIso } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useGoalProgress } from '@/queries/goals';
import { useProfile } from '@/queries/profile';
import { useAllReviews } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { HomeEmpty } from './HomeEmpty';
import { InProgressCard } from './InProgressCards';
import { MonthCircles } from './MonthCircles';
import { SectionHeader } from './SectionHeader';
import { TodayQuoteBanner } from './TodayQuoteBanner';
import { useThisMonth, useTodayQuote } from './useHomeModel';

/** 섹션 사이 간격 (SCREENS W 공통 48~56px) */
const SECTION_GAP = 52;
/** 이 폭부터 달력 | 최근 리뷰 2단 */
const TWO_COLUMN = 960;
const SHELF_COVER = 104;
/** 진행 중 카드는 두 줄(3열 × 2)까지 — 나머지는 "전체 보기" (모바일은 가로 슬라이드로 전부) */
const IN_PROGRESS_MAX = 6;

/**
 * W1 홈 (웹) — 인사 문구 → 지금 읽는 중·보는 중(3열) → 오늘의 문장 띠(화면 폭 전체)
 * → 이번 달 날짜 원 달력 | 최근 리뷰 2단 → 최근 완료 표지 한 줄. 기록이 없으면 23 빈 상태.
 * 인사 문구 아래 올해 목표 카드 2개(목표가 있을 때, 없으면 "올해 목표 정하기" 링크).
 * 데이터·규칙은 02 와 같음. + 버튼은 상단 메뉴의 "기록 추가".
 */
export function HomeWeb() {
  const { colors } = useTheme();
  const list = useWorkList();

  let body: ReactNode;
  if (list.isPending) {
    body = <DashboardSkeleton />;
  } else if (list.error && !list.data) {
    body = (
      <PageContainer style={styles.error}>
        <Text color="textSecondary">기록을 불러오지 못했어요.</Text>
        <Button label="다시 시도" variant="secondary" onPress={() => list.refetch()} />
      </PageContainer>
    );
  } else if (!list.data?.length) {
    body = (
      <PageContainer maxWidth={560} style={styles.empty}>
        <Text variant="title" style={styles.center}>
          환영해요
        </Text>
        <HomeEmpty />
      </PageContainer>
    );
  } else {
    body = <Dashboard items={list.data} />;
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <PageContainer style={styles.search}>
        <HomeSearch />
      </PageContainer>
      {body}
    </ScrollView>
  );
}

function Dashboard({ items }: { items: WorkListItem[] }) {
  const today = todayIso();
  const { width } = useWindowDimensions();
  const twoColumn = width >= TWO_COLUMN;
  const month = useThisMonth(today);
  const profile = useProfile();
  const nickname = profile.data?.nickname;
  // 리뷰가 하나도 없으면 오른쪽 열이 안내 한 줄만 남아 텅 빔 → 그 자리에 최근 표지를 올리고 리뷰 안내는 아래로
  const reviews = useAllReviews();
  const shelfBeside = twoColumn && !!reviews.data && reviews.data.length === 0;

  return (
    <View style={styles.sections}>
      <PageContainer style={styles.greeting}>
        <Text variant="caption" color="textSecondary">
          {nickname ? `${nickname}님, 안녕하세요` : '안녕하세요'}
        </Text>
        <Text variant="pageTitle" accessibilityRole="header">
          {month.loaded ? monthGreeting(month.counts) : ' '}
        </Text>
        <YearGoals today={today} />
      </PageContainer>

      <PageContainer>
        <InProgressSection items={inProgressFirst(items)} today={today} />
      </PageContainer>

      <QuoteSection today={today} />

      <PageContainer style={[styles.split, !twoColumn && styles.stack]}>
        <View style={twoColumn ? styles.calendarCol : undefined}>
          <MonthSection today={today} month={month} />
        </View>
        <View style={twoColumn ? styles.flex : undefined}>
          {shelfBeside ? <RecentShelf items={items} /> : <ReviewsSection />}
        </View>
      </PageContainer>

      <PageContainer>
        {shelfBeside ? <ReviewsSection /> : <RecentShelf items={items} />}
      </PageContainer>
    </View>
  );
}

/** 처음 불러오는 동안 — 인사 · 지금 읽는 중 카드 3장 · 달력 자리를 같은 모양으로 비워 둠 */
function DashboardSkeleton() {
  const { width } = useWindowDimensions();
  const twoColumn = width >= TWO_COLUMN;
  return (
    <View style={styles.sections} accessible accessibilityLabel="홈을 불러오는 중" aria-busy>
      <PageContainer style={styles.greeting}>
        <Skeleton width={96} height={14} />
        <Skeleton width={320} height={32} style={styles.skeletonTitle} />
      </PageContainer>
      <PageContainer style={styles.section}>
        <Skeleton width={160} height={20} />
        <CardGrid minItemWidth={300} maxColumns={3}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={132} radius={radius.card} />
          ))}
        </CardGrid>
      </PageContainer>
      <PageContainer style={[styles.split, !twoColumn && styles.stack]}>
        <View style={[styles.section, twoColumn && styles.calendarCol]}>
          <Skeleton width={96} height={20} />
          <Skeleton height={380} radius={radius.card} />
        </View>
      </PageContainer>
    </View>
  );
}

/** W1 올해 목표 카드 2개 — 누르면 목표 고치기 */
function YearGoals({ today }: { today: string }) {
  const { colors } = useTheme();
  const year = Number(today.slice(0, 4));
  const { progress, loaded, hasGoal } = useGoalProgress(year);
  if (!loaded) return null;
  if (!hasGoal) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={openGoals}
        style={({ hovered }: WebPressState) => [styles.goalLink, { opacity: hovered ? 0.7 : 1 }]}>
        <Text variant="caption" color="textSecondary" style={styles.underline}>
          {year}년 목표 정하기
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.goals}>
      <CardGrid minItemWidth={260} maxColumns={2}>
        {progress.map((p) => (
          <Pressable
            key={p.type}
            accessibilityRole="button"
            accessibilityHint="올해 목표를 고쳐요"
            onPress={openGoals}
            style={({ hovered }: WebPressState) => [
              styles.card,
              styles.goalCard,
              {
                backgroundColor: colors.card,
                borderColor: hovered ? colors.borderStrong : colors.border,
              },
            ]}>
            <GoalBar item={p} today={today} year={year} thick />
          </Pressable>
        ))}
      </CardGrid>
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
        <CardGrid minItemWidth={300} maxColumns={3}>
          {items.slice(0, IN_PROGRESS_MAX).map((it, i) => (
            <Reveal key={it.workId} index={i}>
              <InProgressCard item={it} today={today} />
            </Reveal>
          ))}
        </CardGrid>
      ) : (
        <EmptyHint
          text="지금 읽거나 보는 작품이 없어요."
          action="작품 찾기"
          onAction={() => router.push('/search')}
        />
      )}
    </View>
  );
}

function QuoteSection({ today }: { today: string }) {
  const { quote, next } = useTodayQuote(today);
  if (!quote) return null;
  return (
    <View style={styles.section}>
      <PageContainer>
        <SectionHeader title="오늘의 문장" link="모아보기" onLink={() => router.push('/quotes')} />
      </PageContainer>
      <TodayQuoteBanner quote={quote} onNext={next} />
    </View>
  );
}

function MonthSection({ today, month }: { today: string; month: ReturnType<typeof useThisMonth> }) {
  const { colors } = useTheme();
  const goCalendar = () => openRecords({ mode: 'calendar' });
  return (
    <View style={styles.section}>
      <SectionHeader title={`${month.month}월 기록`} link="캘린더 보기" onLink={goCalendar} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${month.month}월 기록. 영화 ${month.counts.movie}편, 책 ${month.counts.book}권`}
        accessibilityHint="캘린더로 가요"
        onPress={goCalendar}
        style={({ hovered }: WebPressState) => [
          styles.card,
          styles.monthCard,
          {
            backgroundColor: colors.card,
            borderColor: hovered ? colors.borderStrong : colors.border,
          },
        ]}>
        <View style={styles.counts}>
          <Count label="영화" value={month.counts.movie} unit="편" color={colors.movie} />
          <Count label="책" value={month.counts.book} unit="권" color={colors.book} />
        </View>
        <MonthCircles
          year={month.year}
          month={month.month}
          kinds={month.kinds}
          today={today}
          circleSize={38}
        />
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
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
      <Text variant="heading">
        {value}
        <Text variant="caption" color="textSecondary">
          {` ${unit}`}
        </Text>
      </Text>
    </View>
  );
}

function ReviewsSection() {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, 3) ?? [];
  return (
    <View style={styles.section}>
      <SectionHeader
        title="최근 리뷰"
        link={recent.length ? '전체 보기' : undefined}
        onLink={() => router.push('/reviews')}
      />
      {recent.length ? (
        recent.map((r) => (
          <ReviewFeedCard
            key={r.id}
            item={r}
            onPress={() => router.push({ pathname: '/work/[id]', params: { id: r.work.id } })}
          />
        ))
      ) : reviews.isPending ? null : (
        <EmptyHint
          text="아직 남긴 리뷰가 없어요. 다 보거나 읽은 작품에 쓸 수 있어요."
          action="리뷰 쓸 작품 고르기"
          onAction={() => router.push('/library')}
        />
      )}
    </View>
  );
}

/** 최근 완료 표지 한 줄 — 폭에 들어가는 만큼만 (SCREENS W1 "최근 서재에 걸린 포스터 한 줄"의 MVP) */
function RecentShelf({ items }: { items: WorkListItem[] }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, SHELF_COVER, spacing.lg);
  const shown = recentDone(items, columns);
  if (!recentDone(items, 1).length) return null;
  const coverWidth = width > 0 ? (width - spacing.lg * (columns - 1)) / columns : SHELF_COVER;

  return (
    <View style={styles.section}>
      <SectionHeader
        title="최근에 본 것 · 읽은 것"
        link="서재 보기"
        onLink={() => router.push('/library')}
      />
      <View onLayout={onLayout} style={styles.shelf}>
        {width > 0
          ? shown.map((it, i) => (
              <Reveal key={it.workId} index={i}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`${it.title} 상세`}
                  onPress={() => router.push({ pathname: '/work/[id]', params: { id: it.workId } })}
                  style={({ hovered }: WebPressState) => [
                    styles.shelfItem,
                    { width: coverWidth, opacity: hovered ? 0.85 : 1 },
                  ]}>
                  <Cover
                    uri={it.coverUrl}
                    cacheKey={it.coverCacheKey}
                    title={it.title}
                    type={it.type}
                    width={coverWidth}
                    fallbackColor={it.palette?.[0]}
                  />
                  <Text variant="caption" numberOfLines={1}>
                    {it.title}
                  </Text>
                </Pressable>
              </Reveal>
            ))
          : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: 80 },
  // 검색 미리보기 패널이 아래 섹션 위로 뜨게
  search: { zIndex: 1, marginBottom: spacing.xxl },
  error: { gap: spacing.md },
  empty: { gap: spacing.sm },
  center: { textAlign: 'center' },
  sections: { gap: SECTION_GAP },
  greeting: { gap: spacing.xxs },
  skeletonTitle: { marginTop: spacing.xxs },
  goals: { marginTop: spacing.lg },
  goalCard: { padding: spacing.lg },
  goalLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  section: { gap: spacing.md },
  split: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: SECTION_GAP },
  calendarCol: { width: 400 },
  flex: { flex: 1 },
  card: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
  monthCard: { padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
  counts: { flexDirection: 'row', gap: spacing.xl, alignSelf: 'stretch' },
  count: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  shelf: { flexDirection: 'row', gap: spacing.lg, width: '100%' },
  shelfItem: { gap: spacing.xs },
});
