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
import { initialDay, monthByType, recentDone } from '@/domain/home';
import type { IsoDate, WorkType } from '@/domain/types';
import { gridColumns } from '@/domain/layout';
import { inProgressFirst } from '@/domain/stats';
import type { GoalProgress } from '@/domain/goal';
import type { WorkListItem } from '@/domain/workList';
import { openGoals } from '@/features/goals/openGoals';
import { HomeSearch } from '@/features/search/HomeSearch';
import { openRecords } from '@/features/records/openRecords';
import { today as todayIso } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useMonthGoalProgress } from '@/queries/goals';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { numeric, radius, spacing } from '@/theme/tokens';

import { HomeEmpty } from './HomeEmpty';
import { InProgressCard } from './InProgressCards';
import { MonthCircles } from './MonthCircles';
import { SectionHeader } from './SectionHeader';
import { DayRecords } from './DayRecords';
import { HomeHero } from './HomeHero';
import { ReviewIssue } from './ReviewIssue';
import { TodayQuoteCard } from './TodayQuoteCard';
import { useThisMonth, useTodayQuote } from './useHomeModel';

/** 섹션 사이 간격 (SCREENS W 공통 48~56px) */
const SECTION_GAP = 52;
/** 이 폭부터 책 | 영화 카드 · 달력 | 고른 날 2단 */
const TWO_COLUMN = 960;
const SHELF_COVER = 104;
/** 진행 중 카드는 두 줄(3열 × 2)까지 — 나머지는 "전체 보기" (모바일은 가로 슬라이드로 전부) */
const IN_PROGRESS_MAX = 6;

/**
 * W1 홈 (웹) — 검색바 → 달마다 다른 머리 문구 + "이번 달 책 N권, 영화 N편"
 * → 이번 달 책 · 영화 카드(기록 목록 + 다 읽은/본 막대) · 올해 목표
 * → 지금 읽는 중·보는 중 → 이번 달 기록(개수 · 날짜 원 달력 | 고른 날의 기록)
 * → 최근에 본 것·읽은 것 → 최근 리뷰 → 오늘의 문장. 기록이 없으면 23 빈 상태.
 * 데이터·규칙은 02 와 같음(회차 기준). + 버튼은 상단 메뉴의 "기록 추가".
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
  // 머리 숫자 줄(HomeHero)은 올해 목표, 책 · 영화 상자 막대는 이번 달 목표
  const goals = useMonthGoalProgress(Number(today.slice(0, 4)), Number(today.slice(5, 7)));

  return (
    <View style={styles.sections}>
      <PageContainer>
        <HomeHero today={today} month={month} wide={twoColumn} />
      </PageContainer>

      <PageContainer style={[styles.pair, !twoColumn && styles.stackPair]}>
        <TypeCard
          type="book"
          entries={month.entries}
          loaded={month.loaded}
          goal={goals.loaded ? goals.progress.find((p) => p.type === 'book') : undefined}
        />
        <TypeCard
          type="movie"
          entries={month.entries}
          loaded={month.loaded}
          goal={goals.loaded ? goals.progress.find((p) => p.type === 'movie') : undefined}
        />
      </PageContainer>

      <QuoteBand today={today} wide={twoColumn} />

      <PageContainer>
        <InProgressSection items={inProgressFirst(items)} today={today} />
      </PageContainer>

      <PageContainer>
        <MonthPanel today={today} month={month} twoColumn={twoColumn} />
      </PageContainer>

      <PageContainer>
        <RecentShelf items={items} />
      </PageContainer>

      <PageContainer>
        <ReviewIssue wide={twoColumn} />
      </PageContainer>
    </View>
  );
}

/** 오늘의 문장 — 책 · 영화 상자 아래 화면 폭 띠. 문장이 없으면 안 보임 */
function QuoteBand({ today, wide }: { today: IsoDate; wide: boolean }) {
  const { quote, next } = useTodayQuote(today);
  if (!quote) return null;
  return <TodayQuoteCard quote={quote} onNext={next} wide={wide} />;
}

/** 처음 불러오는 동안 — 머리 · 책/영화 카드 · 지금 읽는 중 · 이번 달 기록 자리를 같은 모양으로 비워 둠 */
function DashboardSkeleton() {
  const { width } = useWindowDimensions();
  const twoColumn = width >= TWO_COLUMN;
  return (
    <View style={styles.sections} accessible accessibilityLabel="홈을 불러오는 중" aria-busy>
      <PageContainer style={styles.head}>
        <Skeleton width={320} height={32} />
        <Skeleton width={200} height={20} style={styles.skeletonTitle} />
      </PageContainer>
      <PageContainer style={[styles.pair, !twoColumn && styles.stackPair]}>
        <Skeleton height={168} radius={radius.card} style={styles.flex} />
        <Skeleton height={168} radius={radius.card} style={styles.flex} />
      </PageContainer>
      <PageContainer style={styles.section}>
        <Skeleton width={160} height={20} />
        <CardGrid minItemWidth={300} maxColumns={3}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={132} radius={radius.card} />
          ))}
        </CardGrid>
      </PageContainer>
      <PageContainer>
        <Skeleton height={420} radius={radius.card} />
      </PageContainer>
    </View>
  );
}

const TYPE_WORD = {
  book: {
    name: '책',
    unit: '권',
    done: '다 읽은',
    doing: '읽는 중',
    none: '이번 달 기록한 책이 없어요.',
  },
  movie: {
    name: '영화',
    unit: '편',
    done: '다 본',
    doing: '보는 중',
    none: '이번 달 기록한 영화가 없어요.',
  },
} as const;
/** 책 · 영화 카드에 보이는 기록 줄 수 — 나머지는 "외 N권" */
const TYPE_ROWS = 3;

/** W1 이번 달 책 / 영화 상자 — 이번 달 기록한 작품(완료 먼저, 읽는/보는 중은 꼬리표) + 이번 달 목표 막대 */
function TypeCard({
  type,
  entries,
  loaded,
  goal,
}: {
  type: WorkType;
  entries: ReturnType<typeof useThisMonth>['entries'];
  loaded: boolean;
  /** 이번 달 목표 진행 (목표를 불러오기 전이면 undefined) */
  goal: GoalProgress | undefined;
}) {
  const { colors } = useTheme();
  const word = TYPE_WORD[type];
  const { items, total } = monthByType(entries, type);
  const rest = total - TYPE_ROWS;
  return (
    <View style={[styles.card, styles.typeCard, panelColors(colors)]}>
      <Text variant="bodyMedium" accessibilityRole="header">
        {word.name}
      </Text>
      <View style={styles.typeList}>
        {!loaded ? null : total ? (
          items
            .slice(0, TYPE_ROWS)
            .map((r) => (
              <WorkLine
                key={r.recordId}
                workId={r.workId}
                title={r.title}
                creators={r.creators}
                tag={r.status === 'in_progress' ? word.doing : undefined}
              />
            ))
        ) : (
          <Text variant="caption" color="textSecondary">
            {word.none}
          </Text>
        )}
        {rest > 0 ? (
          <Text variant="caption" color="textSecondary">
            {`외 ${rest}${word.unit}`}
          </Text>
        ) : null}
      </View>
      <GoalBarRow type={type} goal={goal} />
    </View>
  );
}

/** 상자 아래 막대 — 이번 달 목표 대비 이번 달에 다 읽은/본 수. 목표가 없으면 "이번 달 목표 정하기" */
function GoalBarRow({ type, goal }: { type: WorkType; goal: GoalProgress | undefined }) {
  const { colors } = useTheme();
  const word = TYPE_WORD[type];
  if (!goal) return <View style={styles.barRow} />;
  if (goal.target == null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`이번 달 ${word.name} 목표 정하기`}
        onPress={openGoals}
        style={({ hovered }: WebPressState) => [styles.barRow, { opacity: hovered ? 0.7 : 1 }]}>
        <Text variant="caption" color="textSecondary">
          이번 달 목표 정하기 ›
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`이번 달 ${word.name} 목표 ${goal.target}${word.unit} 중 ${word.done} ${goal.done}${word.unit}`}
      accessibilityHint="목표를 고쳐요"
      onPress={openGoals}
      style={({ hovered }: WebPressState) => [styles.barRow, { opacity: hovered ? 0.8 : 1 }]}>
      <Text variant="caption" color="textSecondary">
        이번 달 목표
      </Text>
      <View style={[styles.track, { backgroundColor: colors.surface }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${goal.ratio * 100}%`,
              backgroundColor: type === 'book' ? colors.book : colors.movie,
            },
          ]}
        />
      </View>
      <Text variant="caption" color="textSecondary" style={numeric}>
        {`${goal.done}/${goal.target}${word.unit}`}
      </Text>
    </Pressable>
  );
}

/** 작품 한 줄 "제목 · 저자/감독" (+ 아직이면 "읽는 중" 꼬리표) — 누르면 작품 상세 */
function WorkLine({
  workId,
  title,
  creators,
  tag,
}: {
  workId: string;
  title: string;
  creators: string[];
  tag?: string;
}) {
  const { colors } = useTheme();
  const by = creators.slice(0, 2).join(', ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}${by ? `, ${by}` : ''}${tag ? `, ${tag}` : ''} 상세`}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: workId } })}
      style={({ hovered }: WebPressState) => [styles.workLine, { opacity: hovered ? 0.7 : 1 }]}>
      <Text variant="body" numberOfLines={1} style={styles.workText}>
        {title}
        {by ? <Text color="textSecondary">{` · ${by}`}</Text> : null}
      </Text>
      {tag ? (
        <View style={[styles.tag, { borderColor: colors.borderStrong }]}>
          <Text variant="small" color="textSecondary">
            {tag}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function InProgressSection({ items, today }: { items: WorkListItem[]; today: string }) {
  const { colors } = useTheme();
  const header = (
    <SectionHeader
      title="지금 읽는 중 · 보는 중"
      count={items.length || undefined}
      link={items.length ? '전체 보기' : undefined}
      onLink={() => openRecords({ mode: 'list', status: 'in_progress' })}
    />
  );
  if (!items.length) {
    return (
      <View style={[styles.card, styles.panel, panelColors(colors)]}>
        {header}
        <EmptyHint
          text="지금 읽거나 보는 작품이 없어요."
          action="작품 찾기"
          onAction={() => router.push('/search')}
        />
      </View>
    );
  }
  return (
    <View style={styles.section}>
      {header}
      <CardGrid minItemWidth={300} maxColumns={3}>
        {items.slice(0, IN_PROGRESS_MAX).map((it, i) => (
          <Reveal key={it.workId} index={i}>
            <InProgressCard item={it} today={today} />
          </Reveal>
        ))}
      </CardGrid>
    </View>
  );
}

/** W1 이번 달 기록 — 왼쪽 개수 · 날짜 원 달력, 오른쪽 고른 날의 기록. 날짜를 누르면 그날로 */
function MonthPanel({
  today,
  month,
  twoColumn,
}: {
  today: IsoDate;
  month: ReturnType<typeof useThisMonth>;
  twoColumn: boolean;
}) {
  const { colors } = useTheme();
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const day = picked ?? initialDay(month.kinds.keys(), today);
  const dayRecords = month.entries.filter((e) => e.date === day).map((e) => e.record);
  return (
    <View style={[styles.card, styles.panel, panelColors(colors)]}>
      <SectionHeader
        title={`${month.month}월 기록`}
        link="캘린더 보기"
        onLink={() => openRecords({ mode: 'calendar' })}
      />
      <View style={[styles.monthBody, !twoColumn && styles.stackPair]}>
        <View style={[styles.monthLeft, twoColumn && styles.calendarCol]}>
          <View style={styles.counts}>
            <Count kind="book" value={month.counts.book} />
            <Count kind="movie" value={month.counts.movie} />
          </View>
          <MonthCircles
            year={month.year}
            month={month.month}
            kinds={month.kinds}
            today={today}
            circleSize={38}
            selected={day}
            onSelect={setPicked}
          />
        </View>
        <View
          style={[styles.dayCol, twoColumn ? styles.dayColBeside : { borderColor: colors.border }]}>
          <DayRecords
            day={day}
            records={dayRecords}
            recordedDays={month.kinds.keys()}
            today={today}
            onDay={setPicked}
          />
        </View>
      </View>
    </View>
  );
}

/** 이번 달 개수 한 칸 — 그 갈래 색으로 옅게 물들인 작은 면 */
function Count({ kind, value }: { kind: WorkType; value: number }) {
  const { colors } = useTheme();
  const ink = kind === 'movie' ? colors.movieSoftText : colors.bookSoftText;
  const word = TYPE_WORD[kind];
  return (
    <View
      accessible
      accessibilityLabel={`${word.name} ${value}${word.unit}`}
      style={[
        styles.count,
        { backgroundColor: kind === 'movie' ? colors.movieSoft : colors.bookSoft },
      ]}>
      <Text variant="caption" style={{ color: ink }}>
        {word.name}
      </Text>
      <Text variant="title" style={[numeric, { color: ink }]}>
        {value}
        <Text variant="caption" style={{ color: ink }}>
          {` ${word.unit}`}
        </Text>
      </Text>
    </View>
  );
}

/** 최근 완료 표지 한 줄 — 폭에 들어가는 만큼만 (SCREENS W1 "최근 서재에 걸린 포스터 한 줄"의 MVP) */
function RecentShelf({ items }: { items: WorkListItem[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, SHELF_COVER, spacing.lg);
  const shown = recentDone(items, columns);
  if (!recentDone(items, 1).length) return null;
  const coverWidth = width > 0 ? (width - spacing.lg * (columns - 1)) / columns : SHELF_COVER;

  return (
    <View style={[styles.card, styles.panel, panelColors(colors)]}>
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

/** 구역을 담는 흰 카드 — 기존 카드처럼 얇은 테두리 */
function panelColors(colors: ReturnType<typeof useTheme>['colors']) {
  return { backgroundColor: colors.card, borderColor: colors.border };
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: 80 },
  // 검색 미리보기 패널이 아래 섹션 위로 뜨게
  search: { zIndex: 1, marginBottom: spacing.xxl },
  error: { gap: spacing.md },
  empty: { gap: spacing.sm },
  center: { textAlign: 'center' },
  sections: { gap: SECTION_GAP },
  head: { gap: spacing.xs },
  skeletonTitle: { marginTop: spacing.xxs },
  section: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.lg, alignItems: 'stretch' },
  stackPair: { flexDirection: 'column', alignItems: 'stretch' },
  flex: { flex: 1 },
  card: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
  panel: { padding: spacing.xl, gap: spacing.lg },
  typeCard: { flex: 1, padding: spacing.xl, gap: spacing.md },
  typeList: { flex: 1, gap: spacing.xs, minHeight: 22 * TYPE_ROWS + spacing.xs * 2 },
  workText: { flexShrink: 1 },
  tag: {
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  workLine: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    minHeight: 22,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  monthBody: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  monthLeft: { gap: spacing.lg },
  calendarCol: { width: 380 },
  counts: { flexDirection: 'row', gap: spacing.md },
  count: { flex: 1, padding: spacing.md, borderRadius: radius.button, gap: spacing.xxs },
  dayCol: { gap: spacing.sm, paddingTop: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth },
  dayColBeside: { flex: 1, paddingTop: 0, borderTopWidth: 0 },
  shelf: { flexDirection: 'row', gap: spacing.lg, width: '100%' },
  shelfItem: { gap: spacing.xs },
});
