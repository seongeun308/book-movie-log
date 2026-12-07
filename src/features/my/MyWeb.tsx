import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { PageContainer } from '@/components/PageContainer';
import { QuoteCard } from '@/components/QuoteCard';
import { SymbolView, type SFSymbol } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { toIsoDate } from '@/domain/date';
import { sinceLabel, summarizeMy } from '@/domain/my';
import { openDecor } from '@/features/decor/openDecor';
import { quoteFooter } from '@/features/quote/quoteFooter';
import { ReviewFeedCard } from '@/features/review/ReviewCard';
import { SectionHeader } from '@/features/home/SectionHeader';
import type { WebPressState } from '@/lib/responsive';
import { useProfile } from '@/queries/profile';
import { useAllQuotes, useAllReviews } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { EditNicknameButton } from './EditNicknameButton';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));
const SECTION_GAP = 52;
const TWO_COLUMN = 960;

/** 아직 없는 메뉴 (Phase 2) — "준비 중" */
const COMING: { label: string; desc: string; icon: SFSymbol }[] = [
  { label: '올해 목표', desc: '책 · 영화 목표와 진행 막대', icon: 'target' },
  { label: '홈 화면 위젯', desc: '앱에서 설정해요', icon: 'square.grid.2x2' },
  { label: '데이터 백업 · 내보내기', desc: 'CSV · JSON', icon: 'square.and.arrow.up' },
  { label: '다른 앱에서 가져오기', desc: '쓰던 기록 앱의 기록 옮기기', icon: 'square.and.arrow.down' },
];

/**
 * W7 MY (웹) — 프로필 띠(아바타 · 닉네임 · 기록 기간 · 프로필 수정 · 설정 → W8) + 누적 수 4개
 * → 리뷰 모아보기 최근 3개 | 문장 카드 최근 3장 → 서재 꾸미기(21 모달) · 아직 없는 메뉴는 "준비 중". 숫자는 17 과 같음.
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
            <Count
              label="문장"
              value={summary.quotes}
              unit="장"
              loading={loading}
              href="/quotes"
            />
          </View>
        </View>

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
          <CardGrid minItemWidth={240}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="서재 꾸미기, 벽지 · 액자 · 책장 재질"
              onPress={() => openDecor('wall')}
              style={({ hovered }: WebPressState) => [
                styles.soon,
                styles.ready,
                { borderColor: colors.border, backgroundColor: hovered ? colors.surface : 'transparent' },
              ]}>
              <SymbolView name="paintbrush" tintColor={colors.text} size={20} />
              <View style={styles.flex}>
                <Text>서재 꾸미기</Text>
                <Text variant="caption" color="textSecondary">
                  벽지 · 액자 · 책장 재질
                </Text>
              </View>
              <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
            </Pressable>
            {COMING.map((c) => (
              <View
                key={c.label}
                accessible
                accessibilityLabel={`${c.label}, 준비 중`}
                style={[styles.soon, { borderColor: colors.border }]}>
                <SymbolView name={c.icon} tintColor={colors.textSecondary} size={20} />
                <View style={styles.flex}>
                  <Text color="textSecondary">{c.label}</Text>
                  <Text variant="caption" color="textSecondary">
                    {c.desc}
                  </Text>
                </View>
                <Text variant="small" color="textSecondary">
                  준비 중
                </Text>
              </View>
            ))}
          </CardGrid>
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
      <Text variant="title">
        {loading ? '–' : value.toLocaleString()}
        <Text variant="caption" color="textSecondary">
          {loading ? '' : ` ${unit}`}
        </Text>
      </Text>
    </Pressable>
  );
}

function RecentReviews() {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, 3) ?? [];
  return (
    <View style={styles.section}>
      <SectionHeader title="리뷰 모아보기" link="전체 보기" onLink={() => router.push('/reviews')} />
      {recent.length ? (
        recent.map((r) => (
          <ReviewFeedCard
            key={r.id}
            item={r}
            onPress={() => router.push({ pathname: '/work/[id]', params: { id: r.work.id } })}
          />
        ))
      ) : (
        <Text variant="caption" color="textSecondary">
          {reviews.isPending ? ' ' : '아직 남긴 리뷰가 없어요.'}
        </Text>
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
      ) : (
        <Text variant="caption" color="textSecondary">
          {quotes.isPending ? ' ' : '아직 남긴 문장 카드가 없어요.'}
        </Text>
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
    borderRadius: 44,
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
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  // 열린 메뉴 (서재 꾸미기) — 준비 중 칸과 같은 모양, 실선
  ready: { borderStyle: 'solid' },
});
