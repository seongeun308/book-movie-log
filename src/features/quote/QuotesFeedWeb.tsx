import { router, Stack } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { MenuButton } from '@/components/MenuButton';
import { Reveal } from '@/components/motion/Reveal';
import { PageContainer } from '@/components/PageContainer';
import { QuoteCard } from '@/components/QuoteCard';
import { SearchField } from '@/components/SearchField';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { gridColumns } from '@/domain/layout';
import { masonryColumns, quoteCardWeight, shuffle, sortQuotes } from '@/domain/quote';
import { matchesQuery } from '@/domain/review';
import type { SearchScope } from '@/domain/search';
import { openExport } from '@/features/export/openExport';
import { Alert } from '@/lib/alert';
import { showActions } from '@/lib/actionSheet';
import type { WebPressState } from '@/lib/responsive';
import { useAllQuotes, useDeleteQuote, type QuoteFeedItem } from '@/queries/reviews';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { quoteFooter } from './quoteFooter';

type FeedSort = 'latest' | 'oldest' | 'shuffle';
const SORT_LABEL: Record<FeedSort, string> = {
  latest: '최신순',
  oldest: '오래된 순',
  shuffle: '섞기',
};
const SCOPES: { value: SearchScope; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화 대사' },
  { value: 'book', label: '책 문장' },
];
/** 카드 최소 폭 — 넓으면 3열, 좁으면 2열·1열 (SCREENS W15) */
const MIN_CARD = 280;
const GAP = spacing.lg;
const PAGE = 30;

/**
 * W15 문장 카드 모아보기 (웹 — 좁은 폭에서도 이 배치, 열 수만 줄어듦) — 전체/영화 대사/책 문장 · 정렬 · 문장 검색 · "문장 남기기"
 * → 높이가 다른 카드를 엇갈려 쌓는 그리드. 카드마다 더보기(수정 · 삭제). 이미지로 저장(W19)은 Phase 2.
 */
export function QuotesFeedWeb() {
  const { colors } = useTheme();
  const quotes = useAllQuotes();
  const remove = useDeleteQuote();
  const [scope, setScope] = useState<SearchScope>('all');
  const [sort, setSort] = useState<FeedSort>('latest');
  const [query, setQuery] = useState('');
  // 섞은 순서는 id 목록으로 기억 → 검색·범위를 바꿔도 다시 섞이지 않음
  const [order, setOrder] = useState<string[]>([]);
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState(PAGE);

  const filtered = (quotes.data ?? []).filter(
    (q) =>
      (scope === 'all' || q.work.type === scope) &&
      matchesQuery([q.text, q.memo, q.character, q.work.title], query),
  );
  const sorted =
    sort === 'shuffle'
      ? [...filtered].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
      : sortQuotes(filtered, sort);
  const visible = sorted.slice(0, shown);
  const columns = gridColumns(width, MIN_CARD, GAP, 3);
  const cols = masonryColumns(visible, columns, quoteCardWeight);
  const position = new Map(visible.map((q, i) => [q.id, i]));

  const changeSort = (s: FeedSort) => {
    if (s === 'shuffle') setOrder(shuffle((quotes.data ?? []).map((q) => q.id)));
    setSort(s);
    setShown(PAGE);
  };

  const onScroll = ({ layoutMeasurement, contentOffset, contentSize }: NativeScrollEvent) => {
    if (
      shown < sorted.length &&
      layoutMeasurement.height + contentOffset.y >= contentSize.height - 600
    )
      setShown((n) => n + PAGE);
  };

  const openMenu = (q: QuoteFeedItem) =>
    showActions(
      q.work.title,
      [
        {
          label: '이미지로 저장',
          onPress: () => openExport(q.work.id, 'quote', { quoteId: q.id }),
        },
        {
          label: '수정',
          onPress: () =>
            router.push({ pathname: '/quote/new', params: { workId: q.work.id, quoteId: q.id } }),
        },
        {
          label: '삭제',
          destructive: true,
          onPress: () =>
            Alert.alert('이 카드를 삭제할까요?', undefined, [
              { text: '취소', style: 'cancel' },
              {
                text: '삭제',
                style: 'destructive',
                onPress: () =>
                  remove.mutate(q.id, {
                    onError: (e) => Alert.alert('삭제하지 못했어요', e.message),
                  }),
              },
            ]),
        },
      ],
      { waitForDismiss: false },
    );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false, title: '문장 카드 모아보기' }} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        onScroll={(e) => onScroll(e.nativeEvent)}
        scrollEventThrottle={200}>
        <PageContainer style={styles.page}>
          <View style={styles.titleRow}>
            <Text variant="title">문장 카드 모아보기</Text>
            <Text color="textSecondary" style={styles.flex}>
              {quotes.data ? `${filtered.length}장` : ''}
            </Text>
            <Button
              label="문장 남기기"
              onPress={() => router.push('/quote/new')}
              style={styles.add}
            />
          </View>
          <View style={styles.toolbar}>
            <View style={styles.chips}>
              {SCOPES.map((s) => (
                <Chip
                  key={s.value}
                  label={s.label}
                  selected={scope === s.value}
                  onPress={() => {
                    setScope(s.value);
                    setShown(PAGE);
                  }}
                />
              ))}
              <MenuButton
                title="정렬"
                label={SORT_LABEL[sort]}
                value={sort}
                onChange={changeSort}
                options={(Object.keys(SORT_LABEL) as FeedSort[]).map((s) => ({
                  value: s,
                  label: SORT_LABEL[s],
                }))}
              />
            </View>
            <SearchField
              value={query}
              onChangeText={(q) => {
                setQuery(q);
                setShown(PAGE);
              }}
              placeholder="문장·메모·제목 검색"
              width={280}
            />
          </View>

          {quotes.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
          ) : quotes.isError ? (
            <View style={styles.center}>
              <Text color="textSecondary">{quotes.error.message}</Text>
              <Button label="다시 시도" variant="secondary" onPress={() => quotes.refetch()} />
            </View>
          ) : sorted.length === 0 ? (
            <Text color="textSecondary" style={styles.empty}>
              {query.trim()
                ? '검색 결과가 없어요.'
                : '아직 남긴 문장이 없어요.\n"문장 남기기"로 마음에 남은 문장을 기록해 보세요.'}
            </Text>
          ) : (
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={styles.grid}
              accessibilityLabel={`문장 카드 ${columns}열`}>
              {width > 0
                ? cols.map((col, i) => (
                    <View key={i} style={styles.column}>
                      {col.map((q) => (
                        // 30장씩 더 불러올 때도 새로 붙은 장만 앞에서부터 차례로
                        <Reveal key={q.id} index={(position.get(q.id) ?? 0) % PAGE}>
                          <FeedCard q={q} onMore={() => openMenu(q)} />
                        </Reveal>
                      ))}
                    </View>
                  ))
                : null}
            </View>
          )}
          {shown < sorted.length ? (
            <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
          ) : null}
        </PageContainer>
      </ScrollView>
    </View>
  );
}

/** 카드 — 누르면 작품 상세, 오른쪽 위 더보기(수정 · 삭제) */
function FeedCard({ q, onMore }: { q: QuoteFeedItem; onMore: () => void }) {
  const sub = quoteThemeColors[q.theme].sub;
  return (
    <QuoteCard
      text={q.text}
      theme={q.theme}
      memo={q.memo}
      footer={[q.work.title, quoteFooter(q.work.type, q)].join(' · ')}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: q.work.id } })}
      accessibilityHint="작품 상세로 가요"
      menuSpace
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="카드 더 보기"
          onPress={onMore}
          style={({ hovered }: WebPressState) => [
            styles.more,
            { backgroundColor: hovered ? 'rgba(127,127,127,0.18)' : 'transparent' },
          ]}>
          <SymbolView name="ellipsis" tintColor={sub} size={18} />
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xxxl },
  page: { paddingTop: spacing.xxl, gap: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  add: { paddingHorizontal: spacing.lg },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    justifyContent: 'space-between',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  loading: { marginVertical: spacing.xl },
  center: { alignItems: 'center', gap: spacing.lg, marginTop: spacing.xxl },
  empty: { textAlign: 'center', marginTop: spacing.xxl, lineHeight: 22 },
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: GAP, marginTop: spacing.sm },
  column: { flex: 1, minWidth: 0, gap: GAP },
  more: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
