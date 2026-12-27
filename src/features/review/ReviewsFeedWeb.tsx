import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { BodyText } from '@/components/BodyText';
import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { MenuButton } from '@/components/MenuButton';
import { PageContainer } from '@/components/PageContainer';
import { RatingStars } from '@/components/RatingStars';
import { SearchField } from '@/components/SearchField';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { toIsoDate } from '@/domain/date';
import { formatRating } from '@/domain/rating';
import {
  groupByMonth,
  groupsByMonth,
  matchesQuery,
  monthLabel,
  plainBody,
  REVIEW_SORT_LABEL,
  sortReviews,
  type ReviewSort,
} from '@/domain/review';
import type { SearchScope } from '@/domain/search';
import { createdDate } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useAllReviews, type ReviewFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { radius, spacing } from '@/theme/tokens';

import { SCOPE_OPTIONS } from './scopeOptions';

const SORTS: ReviewSort[] = ['latest', 'oldest', 'ratingHigh', 'ratingLow'];
/** 한 번에 더 그리는 카드 수 (세로 무한 스크롤) */
const PAGE = 20;
const MAX_WIDTH = 880;

type Row =
  | { kind: 'month'; key: string; label: string; count: number }
  | { kind: 'review'; key: string; item: ReviewFeedItem };

/** 작성 시각(기기 시간대)의 달 "YYYY-MM" */
const monthOf = (r: ReviewFeedItem) => toIsoDate(new Date(r.createdAt)).slice(0, 7);

/**
 * W14 리뷰 모아보기 (웹 — 좁은 폭에서도 이 배치) — 본문 880px. 검색 · 전체/영화/책 · 정렬 → 월별 카드, 세로 무한 스크롤.
 * 데이터·거르기 규칙은 19 와 같음 (숨김 리뷰는 서버에서 이미 뺌).
 */
export function ReviewsFeedWeb() {
  const { colors } = useTheme();
  const reviews = useAllReviews();
  const [scope, setScope] = useState<SearchScope>('all');
  const [sort, setSort] = useState<ReviewSort>('latest');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  // 조건이 바뀌면 처음 한 쪽부터
  const reset = () => setShown(PAGE);

  const list = sortReviews(
    (reviews.data ?? []).filter(
      (r) =>
        (scope === 'all' || r.work.type === scope) &&
        matchesQuery([r.work.title, r.oneLiner, r.body ? plainBody(r.body) : null], query),
    ),
    sort,
  );
  const visible = list.slice(0, shown);
  const rows: Row[] = groupsByMonth(sort)
    ? groupByMonth(visible, monthOf).flatMap((g, i) => [
        {
          kind: 'month' as const,
          key: `m:${g.month}:${i}`,
          label: monthLabel(g.month),
          // 달 전체 개수 (아직 안 그린 카드 포함)
          count: list.filter((r) => monthOf(r) === g.month).length,
        },
        ...g.items.map((item) => ({ kind: 'review' as const, key: item.id, item })),
      ])
    : visible.map((item) => ({ kind: 'review' as const, key: item.id, item }));

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text variant="title">리뷰 모아보기</Text>
        <Text color="textSecondary">{reviews.data ? `${list.length}개` : ''}</Text>
      </View>
      <View style={styles.toolbar}>
        <SearchField
          value={query}
          onChangeText={(q) => {
            setQuery(q);
            reset();
          }}
          placeholder="제목·리뷰 내용 검색"
        />
        <View style={styles.scope}>
          <Segmented
            options={SCOPE_OPTIONS}
            value={scope}
            onChange={(s) => {
              setScope(s);
              reset();
            }}
          />
        </View>
        <MenuButton
          title="정렬"
          label={REVIEW_SORT_LABEL[sort]}
          value={sort}
          onChange={(s) => {
            setSort(s);
            reset();
          }}
          options={SORTS.map((s) => ({ value: s, label: REVIEW_SORT_LABEL[s] }))}
        />
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      <Stack.Screen options={{ headerShown: false, title: '리뷰 모아보기' }} />
      {reviews.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : reviews.isError ? (
        <View style={styles.center}>
          <Text color="textSecondary">{reviews.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => reviews.refetch()} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={styles.content}
          ListHeaderComponent={<PageContainer maxWidth={MAX_WIDTH}>{header}</PageContainer>}
          ListEmptyComponent={
            <PageContainer maxWidth={MAX_WIDTH}>
              <Text color="textSecondary" style={styles.empty}>
                {query.trim()
                  ? '검색 결과가 없어요.'
                  : '아직 남긴 리뷰가 없어요.\n완료한 작품의 상세 화면에서 리뷰를 써 보세요.'}
              </Text>
            </PageContainer>
          }
          ListFooterComponent={
            shown < list.length ? (
              <ActivityIndicator style={styles.more} color={colors.textSecondary} />
            ) : undefined
          }
          onEndReached={() => {
            if (shown < list.length) setShown((n) => n + PAGE);
          }}
          onEndReachedThreshold={0.5}
          renderItem={({ item: row }) => (
            <PageContainer maxWidth={MAX_WIDTH}>
              {row.kind === 'month' ? (
                <View style={[styles.month, { borderBottomColor: colors.border }]}>
                  <Text variant="heading">{row.label}</Text>
                  <Text variant="caption" color="textSecondary">
                    {row.count}개
                  </Text>
                </View>
              ) : (
                <FeedCard item={row.item} />
              )}
            </PageContainer>
          )}
        />
      )}
    </View>
  );
}

/** 표지 · 제목 · 종류·회차·날짜 · 평점 · 한 줄 · 감상평 3줄. 스포일러는 눌러서 펼침 */
function FeedCard({ item }: { item: ReviewFeedItem }) {
  const { colors } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const { work } = item;
  const masked = item.hasSpoiler && !revealed;
  const openWork = () => router.push({ pathname: '/work/[id]', params: { id: work.id } });
  const edit = () =>
    router.push({
      pathname: '/review/[recordId]',
      params: { recordId: item.recordId, workId: work.id, reviewId: item.id },
    });

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${work.title} 상세`}
        onPress={openWork}
        style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.85 : 1 })}>
        <Cover
          uri={work.coverUrl}
          title={work.title}
          type={work.type}
          width={72}
          fallbackColor={work.palette?.[0]}
        />
      </Pressable>
      <View style={styles.cardBody}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="link"
            onPress={openWork}
            style={({ hovered }: WebPressState) => [styles.flex, { opacity: hovered ? 0.7 : 1 }]}>
            <Text variant="heading" numberOfLines={1}>
              {work.title}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="리뷰 고치기"
            hitSlop={8}
            onPress={edit}
            style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.6 : 1 })}>
            <Text variant="caption" color="textSecondary">
              수정
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Text variant="caption" color="textSecondary">
            {work.type === 'movie' ? '영화' : '책'} · {item.round}회차 ·{' '}
            {createdDate(item.createdAt)}
          </Text>
          {item.rating !== null ? (
            <View style={styles.rating}>
              <RatingStars value={item.rating} size={14} />
              <Text variant="caption">{formatRating(item.rating)}</Text>
            </View>
          ) : null}
        </View>
        {masked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="스포일러가 있는 리뷰. 눌러서 펼치기"
            onPress={() => setRevealed(true)}
            style={({ hovered }: WebPressState) => [
              styles.spoiler,
              outlineButton(colors, hovered),
            ]}>
            <SymbolView name="eye.slash" tintColor={colors.textSecondary} size={16} />
            <Text variant="caption" color="textSecondary">
              스포일러 포함 · 누르면 펼쳐져요
            </Text>
          </Pressable>
        ) : (
          <>
            {item.oneLiner ? <Text variant="bodyMedium">{item.oneLiner}</Text> : null}
            {item.body ? (
              revealed ? (
                <BodyText color="textSecondary">{item.body}</BodyText>
              ) : (
                <Text color="textSecondary" numberOfLines={3}>
                  {plainBody(item.body)}
                </Text>
              )
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  loading: { marginTop: spacing.xxxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { paddingTop: spacing.xxl, paddingBottom: spacing.xxxl, gap: spacing.md },
  header: { gap: spacing.lg, marginBottom: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  scope: { width: 220 },
  month: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  card: {
    flexDirection: 'row',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  cardBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  spoiler: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    marginTop: spacing.xs,
  },
  more: { marginVertical: spacing.xl },
  empty: { textAlign: 'center', marginTop: spacing.xxl, lineHeight: 22 },
});
