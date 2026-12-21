import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { EmptyHint } from '@/components/EmptyHint';
import { PageContainer } from '@/components/PageContainer';
import { QuoteCard } from '@/components/QuoteCard';
import { SymbolView, type SFSymbol } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { toIsoDate } from '@/domain/date';
import { sinceLabel, summarizeMy } from '@/domain/my';
import { FORMAT_LABEL, useBackupExport } from '@/features/backup/useBackupExport';
import { openDecor } from '@/features/decor/openDecor';
import { GoalBar } from '@/features/goals/GoalBars';
import { openGoals } from '@/features/goals/openGoals';
import { quoteFooter } from '@/features/quote/quoteFooter';
import { ReviewFeedCard } from '@/features/review/ReviewCard';
import { SectionHeader } from '@/features/home/SectionHeader';
import { today as todayIso } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useGoalProgress } from '@/queries/goals';
import { useProfile } from '@/queries/profile';
import { useAllQuotes, useAllReviews } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { numeric, radius, spacing } from '@/theme/tokens';

import { EditNicknameButton } from './EditNicknameButton';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));
const SECTION_GAP = 52;
const TWO_COLUMN = 960;

/** 아직 없는 메뉴 — "준비 중" */
const COMING: { label: string; desc: string; icon: SFSymbol }[] = [
  { label: '홈 화면 위젯', desc: '앱에서 설정해요', icon: 'square.grid.2x2' },
];

/**
 * W7 MY (웹) — 프로필 띠(아바타 · 닉네임 · 기록 기간 · 프로필 수정 · 설정 → W8) + 누적 수 4개
 * → 올해 목표 카드 2개(남은 기간에 필요한 양) → 리뷰 모아보기 최근 3개 | 문장 카드 최근 3장
 * → 서재 꾸미기(21 모달) · 올해의 기록 리캡 · 백업 · 내보내기(JSON · CSV 내려받기) · 아직 없는 메뉴는 "준비 중". 숫자는 17 과 같음.
 */
export function MyWeb() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const twoColumn = width >= TWO_COLUMN;
  const profile = useProfile();
  const list = useWorkList();
  const summary = useMemo(() => summarizeMy(list.data ?? [], toLocalDate), [list.data]);
  const nickname = profile.data?.nickname ?? null;
  const loading = !list.data;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <PageContainer style={styles.sections}>
        <View style={[styles.band, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.profile}>
            <View style={[styles.avatar, { backgroundColor: colors.surface }]}>
              <SymbolView name="person.fill" tintColor={colors.textSecondary} size={36} />
            </View>
            <View style={styles.name}>
              <Text
                variant="title"
                color={nickname ? 'text' : 'textSecondary'}
                accessibilityRole="header">
                {nickname ?? '닉네임 없음'}
              </Text>
              <Text color="textSecondary">{list.data ? sinceLabel(summary.since) : ' '}</Text>
            </View>
            <EditNicknameButton current={nickname} />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="설정"
              onPress={() => router.push('/settings')}
              style={({ hovered }: WebPressState) => [
                styles.gear,
                { backgroundColor: hovered ? colors.border : colors.surface },
              ]}>
              <SymbolView name="gearshape" tintColor={colors.text} size={20} />
              <Text variant="bodyMedium">설정</Text>
            </Pressable>
          </View>
          <View style={[styles.counts, { borderTopColor: colors.border }]}>
            <Count
              label="영화"
              value={summary.movies}
              unit="편"
              loading={loading}
              href={{ pathname: '/library', params: { type: 'movie' } }}
            />
            <Count
              label="책"
              value={summary.books}
              unit="권"
              loading={loading}
              href={{ pathname: '/library', params: { type: 'book' } }}
            />
            <Count
              label="리뷰"
              value={summary.reviews}
              unit="개"
              loading={loading}
              href="/reviews"
            />
            <Count label="문장" value={summary.quotes} unit="장" loading={loading} href="/quotes" />
          </View>
        </View>

        <GoalsSection />

        <View style={[styles.split, !twoColumn && styles.stack]}>
          <View style={styles.flex}>
            <RecentReviews />
          </View>
          <View style={styles.flex}>
            <RecentQuotes />
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader title="더 보기" />
          {/* 설정 화면처럼 한 줄에 한 항목 — 제목만으로 무엇인지 알 수 있어 설명 줄은 두지 않음 */}
          <View
            style={[styles.moreList, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <MoreRow icon="paintbrush" label="서재 꾸미기" onPress={() => openDecor('wall')} />
            <MoreRow
              icon="sparkles"
              label="올해의 기록 리캡"
              onPress={() => router.push('/recap')}
            />
            <BackupRow />
            {COMING.map((c) => (
              <MoreRow key={c.label} icon={c.icon} label={c.label} note={c.desc} />
            ))}
          </View>
        </View>
      </PageContainer>
    </ScrollView>
  );
}

function Count({
  label,
  value,
  unit,
  loading,
  href,
}: {
  label: string;
  value: number;
  unit: string;
  loading: boolean;
  href: Href;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} ${value}${unit}, 보러 가기`}
      onPress={() => router.push(href)}
      style={({ hovered }: WebPressState) => [
        styles.count,
        { backgroundColor: hovered ? colors.surface : 'transparent' },
      ]}>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
      <Text variant="title" style={numeric}>
        {loading ? '–' : value.toLocaleString()}
        <Text variant="caption" color="textSecondary">
          {loading ? '' : ` ${unit}`}
        </Text>
      </Text>
    </Pressable>
  );
}

/** W7 올해 목표 카드 2개 — 책 · 영화 진행 + 남은 기간에 필요한 양. 목표가 없으면 정하기 */
function GoalsSection() {
  const { colors } = useTheme();
  const today = todayIso();
  const year = Number(today.slice(0, 4));
  const { progress, loaded, hasGoal } = useGoalProgress(year);
  return (
    <View style={styles.section}>
      <SectionHeader
        title={`${year}년 목표`}
        link={hasGoal ? '수정' : '정하기'}
        onLink={openGoals}
      />
      {!loaded ? (
        <View style={styles.goalPlaceholder} />
      ) : hasGoal ? (
        <CardGrid minItemWidth={300} maxColumns={2}>
          {progress.map((p) => (
            <View
              key={p.type}
              style={[
                styles.goalCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}>
              <GoalBar item={p} today={today} year={year} showPace thick />
            </View>
          ))}
        </CardGrid>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={openGoals}
          style={({ hovered }: WebPressState) => [
            styles.goalPrompt,
            {
              borderColor: colors.border,
              backgroundColor: hovered ? colors.surface : 'transparent',
            },
          ]}>
          <SymbolView name="target" tintColor={colors.text} size={20} />
          <View style={styles.flex}>
            <Text>올해 책 몇 권, 영화 몇 편?</Text>
            <Text variant="caption" color="textSecondary">
              목표를 정하면 진행 막대와 남은 기간에 필요한 양을 알려 줘요.
            </Text>
          </View>
          <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
        </Pressable>
      )}
    </View>
  );
}

/** 더 보기 목록의 한 줄. onPress 가 없으면 누를 수 없는 안내 줄(오른쪽에 note) */
function MoreRow({
  icon,
  label,
  note,
  onPress,
}: {
  icon: SFSymbol;
  label: string;
  note?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      <SymbolView name={icon} tintColor={onPress ? colors.text : colors.textSecondary} size={20} />
      <Text style={styles.flex} color={onPress ? 'text' : 'textSecondary'} numberOfLines={1}>
        {label}
      </Text>
      {note ? (
        <Text variant="caption" color="textSecondary">
          {note}
        </Text>
      ) : null}
      {onPress ? (
        <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
      ) : null}
    </>
  );
  if (!onPress)
    return (
      <View
        accessible
        accessibilityLabel={`${label}, ${note ?? ''}`}
        style={[styles.moreRow, { borderColor: colors.border }]}>
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.moreRow,
        { borderColor: colors.border, backgroundColor: hovered ? colors.surface : 'transparent' },
      ]}>
      {content}
    </Pressable>
  );
}

/** 데이터 백업 · 내보내기 — JSON · CSV 바로 내려받기 */
function BackupRow() {
  const { colors } = useTheme();
  const backup = useBackupExport();
  return (
    <View style={[styles.moreRow, { borderColor: colors.border }]}>
      <SymbolView name="square.and.arrow.up" tintColor={colors.text} size={20} />
      <Text style={styles.flex} numberOfLines={1}>
        데이터 백업 · 내보내기
      </Text>
      {backup.pending ? (
        <Text variant="caption" color="textSecondary">
          파일을 만드는 중…
        </Text>
      ) : null}
      {(['json', 'csv'] as const).map((f) => (
        <Pressable
          key={f}
          accessibilityRole="button"
          accessibilityLabel={`${FORMAT_LABEL[f]} 내려받기`}
          disabled={backup.pending}
          onPress={() => backup.run(f)}
          style={({ hovered }: WebPressState) => [
            styles.fileButton,
            {
              backgroundColor: hovered ? colors.border : colors.surface,
              opacity: backup.pending ? 0.5 : 1,
            },
          ]}>
          <Text variant="caption">{f.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function RecentReviews() {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, 3) ?? [];
  return (
    <View style={styles.section}>
      <SectionHeader
        title="리뷰 모아보기"
        link="전체 보기"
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
          text="아직 남긴 리뷰가 없어요."
          action="리뷰 쓸 작품 고르기"
          onAction={() => router.push('/library')}
        />
      )}
    </View>
  );
}

function RecentQuotes() {
  const quotes = useAllQuotes();
  const recent = quotes.data?.slice(0, 3) ?? [];
  return (
    <View style={styles.section}>
      <SectionHeader
        title="문장 카드 모아보기"
        link="전체 보기"
        onLink={() => router.push('/quotes')}
      />
      {recent.length ? (
        recent.map((q) => (
          <QuoteCard
            key={q.id}
            text={q.text}
            theme={q.theme}
            compact
            footer={[q.work.title, quoteFooter(q.work.type, q)].join(' · ')}
            onPress={() => router.push({ pathname: '/work/[id]', params: { id: q.work.id } })}
            accessibilityHint="작품 상세로 가요"
          />
        ))
      ) : quotes.isPending ? null : (
        <EmptyHint
          text="아직 남긴 문장 카드가 없어요."
          action="문장 남기기"
          onAction={() => router.push('/quote/new')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: 80 },
  sections: { gap: SECTION_GAP },
  band: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  // 좁으면 버튼이 아래 줄로 내려가게
  name: { flex: 1, minWidth: 200 },
  gear: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
  },
  counts: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  count: { flex: 1, paddingVertical: spacing.lg, paddingHorizontal: spacing.xl, gap: spacing.xxs },
  split: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: SECTION_GAP },
  section: { gap: spacing.md },
  // 목표가 없을 때 정하기를 권하는 칸 — 아직 비어 있다는 뜻으로 점선
  goalPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  moreList: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // 줄 사이는 위 테두리로 — 첫 줄 위 선은 목록 테두리와 겹쳐 안 보임
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: -StyleSheet.hairlineWidth,
  },
  goalCard: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
  },
  goalPlaceholder: { height: 96 },
  fileButton: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    justifyContent: 'center',
  },
});
