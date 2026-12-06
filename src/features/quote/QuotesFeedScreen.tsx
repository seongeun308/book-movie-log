import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { QuoteCard } from '@/components/QuoteCard';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { groupByWork, shuffle } from '@/domain/quote';
import { matchesQuery } from '@/domain/review';
import type { SearchScope } from '@/domain/search';
import { SCOPE_OPTIONS } from '@/features/review/scopeOptions';
import { isWeb } from '@/lib/responsive';
import { useAllQuotes, type QuoteFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, spacing } from '@/theme/tokens';

import { quoteFooter } from './quoteFooter';
import { QuotesFeedWeb } from './QuotesFeedWeb';

type FeedView = 'work' | 'latest' | 'shuffle';

const VIEW_OPTIONS = [
  { value: 'work', label: '작품별' },
  { value: 'latest', label: '최신순' },
  { value: 'shuffle', label: '섞기' },
] as const satisfies readonly { value: FeedView; label: string }[];

const CARD_WIDTH = 220;

/** 20 문장 카드 모아보기 · 웹은 폭과 상관없이 W15 (헤더 검색창이 iOS 전용이라) */
export function QuotesFeedScreen() {
  return isWeb ? <QuotesFeedWeb /> : <QuotesFeedMobile />;
}

/** 20 문장 카드 모아보기 — 전체/영화/책, 작품별 묶음 / 최신순 / 섞기, 문장 검색 */
function QuotesFeedMobile() {
  const { colors } = useTheme();
  const quotes = useAllQuotes();
  const [scope, setScope] = useState<SearchScope>('all');
  const [view, setView] = useState<FeedView>('work');
  const [query, setQuery] = useState('');
  // 섞은 순서는 카드 id 목록으로 기억 → 검색·범위를 바꿔도 다시 섞이지 않음
  const [order, setOrder] = useState<string[]>([]);

  const filtered = (quotes.data ?? []).filter(
    (q) =>
      (scope === 'all' || q.work.type === scope) &&
      matchesQuery([q.text, q.memo, q.character, q.work.title], query),
  );

  const reshuffle = () => {
    setOrder(shuffle((quotes.data ?? []).map((q) => q.id)));
    setView('shuffle');
  };
  const changeView = (v: FeedView) => {
    if (v === 'shuffle') reshuffle();
    else setView(v);
  };

  const flat =
    view === 'shuffle'
      ? [...filtered].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
      : filtered;
  const open = (q: QuoteFeedItem) => router.push(`/work/${q.work.id}`);

  const header = (
    <View style={styles.header}>
      <Segmented options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
      <Segmented options={VIEW_OPTIONS} value={view} onChange={changeView} />
      <Text variant="caption" color="textSecondary">
        문장 카드 {filtered.length}장
      </Text>
    </View>
  );
  const empty = (
    <Text color="textSecondary" style={styles.empty}>
      {query.trim()
        ? '검색 결과가 없어요.'
        : '아직 남긴 문장이 없어요.\n작품 상세 화면에서 마음에 남은 문장을 기록해 보세요.'}
    </Text>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: '문장 카드 모아보기',
          headerSearchBarOptions: {
            placeholder: '문장·메모·제목 검색',
            hideWhenScrolling: false,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="무작위로 섞기"
              onPress={reshuffle}
              style={styles.headerButton}>
              <SymbolView name="shuffle" tintColor={colors.text} size={18} />
            </Pressable>
          ),
        }}
      />
      {quotes.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : quotes.isError ? (
        <View style={styles.center}>
          <Text color="textSecondary">{quotes.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => quotes.refetch()} />
        </View>
      ) : view === 'work' ? (
        <FlatList
          data={groupByWork(filtered)}
          keyExtractor={(g) => g.workId}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item: group }) => {
            const work = group.items[0]!.work;
            return (
              <View style={styles.group}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${work.title}, 카드 ${group.items.length}장. 작품 상세로`}
                  onPress={() => router.push(`/work/${work.id}`)}
                  style={styles.groupRow}>
                  <Cover
                    uri={work.coverUrl}
                    title={work.title}
                    type={work.type}
                    width={32}
                    fallbackColor={work.palette?.[0]}
                  />
                  <Text variant="bodyMedium" numberOfLines={1} style={styles.flex}>
                    {work.title}
                  </Text>
                  <Text variant="caption" color="textSecondary">
                    {group.items.length}장
                  </Text>
                  <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
                </Pressable>
                <FlatList
                  horizontal
                  data={group.items}
                  keyExtractor={(q) => q.id}
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={CARD_WIDTH + spacing.md}
                  decelerationRate="fast"
                  contentContainerStyle={styles.row}
                  renderItem={({ item: q }) => (
                    <View style={{ width: CARD_WIDTH }}>
                      <QuoteCard
                        text={q.text}
                        theme={q.theme}
                        footer={quoteFooter(q.work.type, q)}
                        compact
                      />
                    </View>
                  )}
                />
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={flat}
          keyExtractor={(q) => q.id}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          renderItem={({ item: q }) => (
            <QuoteCard
              text={q.text}
              theme={q.theme}
              memo={q.memo}
              footer={[q.work.title, quoteFooter(q.work.type, q, false)].join(' · ')}
              large
              onPress={() => open(q)}
              accessibilityHint="작품 상세로 가요"
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { marginTop: spacing.xxxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  header: { gap: spacing.md },
  group: { gap: spacing.sm },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: hitSize },
  row: { gap: spacing.md },
  flex: { flex: 1 },
  empty: { textAlign: 'center', marginTop: spacing.xxl, lineHeight: 22 },
  headerButton: { width: hitSize, height: hitSize, alignItems: 'center', justifyContent: 'center' },
});
