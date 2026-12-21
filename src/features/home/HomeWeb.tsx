import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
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
import { dayCountLabel, inProgressFirst } from '@/domain/stats';
import { readingProgress } from '@/domain/progress';
import type { GoalProgress } from '@/domain/goal';
import type { WorkListItem } from '@/domain/workList';
import { openGoals } from '@/features/goals/openGoals';
import { ProgressBar } from '@/features/progress/ProgressBar';
import { openProgress } from '@/features/progress/openProgress';
import { HomeSearch } from '@/features/search/HomeSearch';
import { openRecords } from '@/features/records/openRecords';
import { today as todayIso } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useMonthGoalProgress } from '@/queries/goals';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, numeric, radius, shadow, spacing } from '@/theme/tokens';

import { HomeEmpty } from './HomeEmpty';
import { CoverShelf } from './CoverShelf';
import { GlassPanel } from './GlassPanel';
import { SectionHeader } from './SectionHeader';
import { DayRecords } from './DayRecords';
import { SoftCalendar } from './SoftCalendar';
import { HomeHero } from './HomeHero';
import { ReviewIssue } from './ReviewIssue';
import { TodayQuoteCard } from './TodayQuoteCard';
import { useThisMonth, useTodayQuote } from './useHomeModel';

/** 섹션 사이 간격 (SCREENS W 공통 48~56px) */
const SECTION_GAP = 52;
/** 이 폭부터 책 | 영화 카드 · 달력 | 고른 날 2단 */
const TWO_COLUMN = 960;
/** 최근 본 것 카드 최소 폭 · 표지 폭 */
const RECENT_CARD = 168;
const RECENT_COVER = 96;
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
    finished: '다 읽음',
    doing: '읽는 중',
    none: '이번 달 기록한 책이 없어요.',
  },
  movie: {
    name: '영화',
    unit: '편',
    done: '다 본',
    finished: '다 봄',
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
  const { items, total, done } = monthByType(entries, type);
  const rest = total - TYPE_ROWS;
  const ink = type === 'book' ? colors.bookSoftText : colors.movieSoftText;
  return (
    // 리퀴드 글래스 — 이번 달 맨 앞 작품 표지를 흐려 깔고 서리 판. 표지가 없으면 갈래 색이 비침
    <GlassPanel
      coverUri={items[0]?.coverUrl}
      color={type === 'book' ? colors.book : colors.movie}
      style={styles.typeGlass}>
      <View style={styles.typeCard}>
        <View style={styles.typeHead}>
          <Text variant="bodyMedium" accessibilityRole="header" style={{ color: ink }}>
            {word.name}
          </Text>
          {loaded ? (
            <Text variant="figure" style={[numeric, { color: ink }]}>
              {total}
              <Text variant="body" style={{ color: ink }}>
                {word.unit}
              </Text>
            </Text>
          ) : null}
        </View>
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
        <GoalBarRow type={type} goal={goal} recorded={total} done={done} />
      </View>
    </GlassPanel>
  );
}

/**
 * 상자 아래 막대 — 이번 달 목표가 있으면 목표 대비 다 읽은/본 수,
 * 없으면 이번 달 기록 중 다 읽은/본 수 + "목표 정하기 ›". 누르면 목표 고치기
 */
function GoalBarRow({
  type,
  goal,
  recorded,
  done,
}: {
  type: WorkType;
  goal: GoalProgress | undefined;
  recorded: number;
  done: number;
}) {
  const { colors } = useTheme();
  const word = TYPE_WORD[type];
  if (!goal) return <View style={styles.barRow} />;
  const hasGoal = goal.target != null;
  const ratio = hasGoal ? goal.ratio : recorded ? done / recorded : 0;
  const figure = hasGoal
    ? `${goal.done}/${goal.target}${word.unit}`
    : `${done}/${recorded}${word.unit}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        hasGoal
          ? `이번 달 ${word.name} 목표 ${goal.target}${word.unit} 중 ${word.done} ${goal.done}${word.unit}`
          : `이번 달 기록한 ${word.name} ${recorded}${word.unit} 중 ${word.done} ${done}${word.unit}`
      }
      accessibilityHint={hasGoal ? '목표를 고쳐요' : '이번 달 목표를 정해요'}
      onPress={openGoals}
      style={({ hovered }: WebPressState) => [styles.barRow, { opacity: hovered ? 0.8 : 1 }]}>
      <Text variant="caption" color="textSecondary">
        {hasGoal ? '목표' : word.finished}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.card }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${ratio * 100}%`,
              backgroundColor: type === 'book' ? colors.book : colors.movie,
            },
          ]}
        />
      </View>
      <Text variant="caption" color="textSecondary" style={numeric}>
        {figure}
      </Text>
      {hasGoal ? null : (
        <Text variant="caption" color="accent">
          목표 정하기 ›
        </Text>
      )}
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
      <View style={[styles.tinted, { backgroundColor: colors.tint }]}>
        {header}
        <EmptyHint
          text="지금 읽거나 보는 작품이 없어요."
          action="작품 찾기"
          onAction={() => router.push('/search')}
        />
      </View>
    );
  }
  // 카드 대신 표지 선반 — 표지 밑에 제목 · 지은이 · 며칠째, 책은 진행 막대
  return (
    <View style={styles.section}>
      {header}
      <CoverShelf
        items={items.slice(0, IN_PROGRESS_MAX)}
        minCover={150}
        caption={(it) => <InProgressCaption item={it} today={today} />}
      />
    </View>
  );
}

function InProgressCaption({ item, today }: { item: WorkListItem; today: IsoDate }) {
  const days = dayCountLabel(item.statusDate, today);
  const progress = item.type === 'book' ? readingProgress(item.currentPage, item.pageCount) : null;
  return (
    <View style={styles.caption}>
      <Text variant="bodyMedium" numberOfLines={1}>
        {item.title}
      </Text>
      {item.creators.length ? (
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {item.creators.join(', ')}
        </Text>
      ) : null}
      <Text variant="small" color="textSecondary" numberOfLines={1}>
        {[days, item.latestRound > 1 ? `${item.latestRound}회차` : ''].filter(Boolean).join(' · ')}
      </Text>
      {item.type === 'book' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={progress ? undefined : '현재 페이지 적기'}
          accessibilityHint="지금 읽고 있는 쪽을 적어요"
          onPress={() => openProgress(item.workId, item.latestRecordId)}
          style={({ hovered }: WebPressState) => [styles.progress, { opacity: hovered ? 0.7 : 1 }]}>
          {progress ? (
            <ProgressBar progress={progress} />
          ) : (
            <Text variant="small" color="book" style={styles.addPage}>
              + 현재 페이지
            </Text>
          )}
        </Pressable>
      ) : null}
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
    // 인쇄물처럼 평평하게 — 미색 면 + 1px 실선. 힘은 글씨 크기 대비 · 여백 · 구분선으로
    <View
      style={[styles.monthPanel, { backgroundColor: colors.tintDeep, borderColor: colors.border }]}>
      <View style={[styles.monthHead, { borderBottomColor: colors.border }]}>
        <Text
          accessibilityRole="header"
          accessibilityLabel={`${month.month}월 기록`}
          style={[styles.monthName, { color: colors.text }]}>
          {`${MONTH_NAMES_KO[month.month - 1]}.`}
        </Text>
        <View style={styles.monthMeta}>
          <MonthTotals entries={month.entries} />
          <Pressable
            accessibilityRole="link"
            hitSlop={8}
            onPress={() => openRecords({ mode: 'calendar' })}>
            {({ hovered }: WebPressState) => (
              <Text
                variant="bodyMedium"
                color="textSecondary"
                style={hovered && { color: colors.text, textDecorationLine: 'underline' }}>
                캘린더 보기 ›
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      <View style={[styles.monthBody, !twoColumn && styles.stackPair]}>
        <View style={[styles.monthLeft, twoColumn && styles.calendarCol]}>
          <SoftCalendar
            year={month.year}
            month={month.month}
            kinds={month.kinds}
            today={today}
            selected={day}
            onSelect={setPicked}
          />
        </View>
        <View
          style={[styles.dayCol, twoColumn && styles.dayColBeside, { borderColor: colors.border }]}>
          <DayRecords
            day={day}
            records={dayRecords}
            recordedDays={month.kinds.keys()}
            today={today}
            onDay={setPicked}
            serif
          />
        </View>
      </View>
    </View>
  );
}

/** 벽걸이 시안 머리 오른쪽 — 이번 달 책 N권 · 영화 N편 한 줄 */
function MonthTotals({ entries }: { entries: ReturnType<typeof useThisMonth>['entries'] }) {
  const { colors } = useTheme();
  const book = monthByType(entries, 'book');
  const movie = monthByType(entries, 'movie');
  // 한 줄 — 달력 · 목록과 같은 4px 점으로 책 · 영화를 구분
  return (
    <View style={styles.totals}>
      <View style={[styles.totalDot, { backgroundColor: colors.book }]} />
      <Text variant="bodyMedium" color="bookSoftText">
        책 <Text style={[styles.totalNum, numeric]}>{book.total}</Text>권
      </Text>
      <View style={[styles.totalDot, styles.totalGap, { backgroundColor: colors.movie }]} />
      <Text variant="bodyMedium" color="movieSoftText">
        영화 <Text style={[styles.totalNum, numeric]}>{movie.total}</Text>편
      </Text>
    </View>
  );
}

/** 최근 완료 표지 한 줄 — 폭에 들어가는 만큼만 (SCREENS W1 "최근 서재에 걸린 포스터 한 줄"의 MVP) */
function RecentShelf({ items }: { items: WorkListItem[] }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, RECENT_CARD, spacing.md, 6);
  const shown = recentDone(items, columns);
  if (!recentDone(items, 1).length) return null;
  const cardWidth = width > 0 ? (width - spacing.md * (columns - 1)) / columns : RECENT_CARD;

  return (
    <View style={styles.section}>
      <SectionHeader
        title="최근에 본 것 · 읽은 것"
        link="서재 보기"
        onLink={() => router.push('/library')}
      />
      {/* 옅은 회색 세로 카드 — 표지 뒤로 그 표지 색이 은은하게 번짐 */}
      <View onLayout={onLayout} style={styles.recentRow}>
        {width > 0
          ? shown.map((it, i) => (
              <Reveal key={it.workId} index={i}>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`${it.title} 상세`}
                  onPress={() => router.push({ pathname: '/work/[id]', params: { id: it.workId } })}
                  style={({ hovered }: WebPressState) => [
                    styles.recentCard,
                    {
                      width: cardWidth,
                      backgroundColor: hovered ? colors.surface : colors.tint,
                    },
                  ]}>
                  <View style={styles.recentCoverWrap}>
                    {it.coverUrl ? (
                      // 흐림은 바깥 층에 — 이미지 안에서 흐리면 제 상자에 잘려 납작한 사각형이 됨
                      <View pointerEvents="none" style={styles.recentGlow}>
                        <Image
                          source={{ uri: it.coverUrl }}
                          style={StyleSheet.absoluteFill}
                          contentFit="cover"
                          cachePolicy="disk"
                        />
                      </View>
                    ) : null}
                    <View style={[styles.recentCover, { boxShadow: shadow.cover } as ViewStyle]}>
                      <Cover
                        uri={it.coverUrl}
                        cacheKey={it.coverCacheKey}
                        title={it.title}
                        type={it.type}
                        width={RECENT_COVER}
                        fallbackColor={it.palette?.[0]}
                      />
                    </View>
                  </View>
                  <View style={styles.recentText}>
                    <Text variant="bodyMedium" numberOfLines={1} style={styles.center}>
                      {it.title}
                    </Text>
                    {it.creators.length ? (
                      <Text
                        variant="caption"
                        color="textSecondary"
                        numberOfLines={1}
                        style={styles.center}>
                        {it.creators.join(', ')}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              </Reveal>
            ))
          : null}
      </View>
    </View>
  );
}

/** 달 기록 머리 — 한글로 적은 달 이름 + 마침표, 원티드 산스 굵게 */
const MONTH_NAMES_KO = [
  '일월',
  '이월',
  '삼월',
  '사월',
  '오월',
  '유월',
  '칠월',
  '팔월',
  '구월',
  '시월',
  '십일월',
  '십이월',
] as const;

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
  tinted: { padding: spacing.xl, gap: spacing.lg, borderRadius: radius.card },
  monthPanel: {
    padding: spacing.xl,
    gap: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  calendarLink: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  // 머리 아래 1px 실선 — 잡지 지면의 머리띠처럼
  monthHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
  },
  // 벽걸이 달력처럼 좁고 높은 영문 대문자
  // 홈 맨 위 매달 문구(heroTitle 52)보다 작게, 오른쪽 날짜(28)와는 가깝게
  monthName: { fontFamily: fonts.sansBold, fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  recentRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  recentCard: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.md,
    borderRadius: 20,
    overflow: 'hidden',
  },
  recentCoverWrap: { alignItems: 'center', justifyContent: 'center' },
  // 표지보다 크게 흐려 깐 같은 표지 — 은은한 빛
  recentGlow: {
    position: 'absolute',
    width: RECENT_COVER * 1.35,
    height: RECENT_COVER * 1.85,
    opacity: 0.75,
    filter: 'blur(30px) saturate(160%)',
  } as ViewStyle,
  recentCover: { borderRadius: radius.cover },
  recentText: { alignSelf: 'stretch', gap: spacing.xxs },
  caption: { gap: spacing.xxs },
  progress: { paddingTop: spacing.xs },
  addPage: { textDecorationLine: 'underline' },
  typeGlass: { flex: 1 },
  typeCard: { flex: 1, padding: spacing.xl, gap: spacing.md },
  typeHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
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
  // 세로선이 달력 마지막 날짜 원과 목록 글자 사이 가운데에 오도록:
  // 달력 칸 안쪽 여백(원 바깥 약 9px) + gap 24 ≈ 선 오른쪽 여백 32
  monthBody: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },
  monthLeft: { gap: spacing.lg },
  calendarCol: { width: 380 },
  // 합계와 링크를 한 줄로 — 달 이름 높이 가운데에
  monthMeta: {
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    columnGap: spacing.xl,
    rowGap: spacing.xs,
  },
  totals: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  totalDot: { width: 4, height: 4, borderRadius: 2 },
  totalGap: { marginLeft: spacing.sm },
  totalNum: { fontFamily: fonts.sansBold },
  dayCol: { gap: spacing.sm, paddingTop: spacing.lg, borderTopWidth: 1 },
  // 두 단일 때는 달력과 목록 사이 세로 1px 실선
  dayColBeside: {
    flex: 1,
    paddingTop: 0,
    borderTopWidth: 0,
    borderLeftWidth: 1,
    paddingLeft: spacing.xxl,
  },
});
