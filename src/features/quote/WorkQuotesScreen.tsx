import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AddButton } from '@/components/AddButton';
import { Button } from '@/components/Button';
import { MenuButton } from '@/components/MenuButton';
import { QuoteCard } from '@/components/QuoteCard';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { WebPageHead } from '@/components/WebPageHead';
import { quoteSortLabel, sortQuotes, type QuoteItem, type QuoteSort } from '@/domain/quote';
import { roundCounts } from '@/domain/review';
import { latestRound } from '@/domain/status';
import type { WorkType } from '@/domain/types';
import { useWorkDetail } from '@/queries/records';
import { useIsWideWeb } from '@/lib/responsive';
import { useWorkQuotes } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, spacing } from '@/theme/tokens';

import { quoteFooter } from './quoteFooter';
import { openNewQuote } from './openNewQuote';

const SORTS: QuoteSort[] = ['latest', 'oldest', 'position', 'round'];

/** 04-2 문장 카드 전체 보기 (작품별) — 회차 · 정렬 · 격자(2열)/리스트, + → 13 */
export function WorkQuotesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const detail = useWorkDetail(id);
  const quotes = useWorkQuotes(id);
  const [round, setRound] = useState<number | 'all'>('all');
  const [sort, setSort] = useState<QuoteSort>('latest');
  const [grid, setGrid] = useState(true);
  // 웹 1120px 틀: 격자 3열, 리스트형은 한 줄 길이 제한
  const wide = useIsWideWeb();
  const gridColumns = wide ? 3 : 2;

  const type: WorkType = detail.data?.work.type ?? 'book';
  const all = quotes.data ?? [];
  const counts = roundCounts(
    all.filter((q): q is QuoteItem & { round: number } => q.round !== null),
  );
  const list = sortQuotes(round === 'all' ? all : all.filter((q) => q.round === round), sort);
  const latest = detail.data ? latestRound(detail.data.records) : null;

  const add = () => detail.data && openNewQuote(id, detail.data.work.type, latest?.id);
  const edit = (q: QuoteItem) =>
    router.push({ pathname: '/quote/new', params: { workId: id, quoteId: q.id } });

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: detail.data
            ? `${detail.data.work.title} ${type === 'movie' ? '대사' : '문장'}`
            : '문장 카드',
          // 넓은 웹: 스택 헤더 대신 본문 틀 안의 머리 줄 (헤더 제목이 창 왼쪽 끝에 붙어서)
          headerShown: !wide,
        }}
      />
      {quotes.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : quotes.isError ? (
        <View style={styles.center}>
          <Text color="textSecondary">{quotes.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => quotes.refetch()} />
        </View>
      ) : (
        <FlatList
          key={grid ? `grid${gridColumns}` : 'list'}
          data={list}
          numColumns={grid ? gridColumns : 1}
          keyExtractor={(q) => q.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, wide && !grid && styles.webList]}
          columnWrapperStyle={grid ? styles.columns : undefined}
          ListHeaderComponent={
            <>
              {wide ? (
                <WebPageHead
                  backLabel={detail.data?.work.title ?? '작품'}
                  fallback={`/work/${id}`}
                  title={type === 'movie' ? '대사' : '문장'}
                />
              ) : null}
              <View style={styles.toolbar}>
                <MenuButton
                  title="회차"
                  label={round === 'all' ? '전체 회차' : `${round}회차`}
                  value={round}
                  onChange={setRound}
                  options={[
                    { value: 'all' as const, label: `전체 회차 (${all.length})` },
                    ...counts.map((c) => ({
                      value: c.round,
                      label: `${c.round}회차 (${c.count})`,
                    })),
                  ]}
                />
                <View style={styles.flex} />
                <MenuButton
                  title="정렬"
                  label={quoteSortLabel(type, sort)}
                  value={sort}
                  onChange={setSort}
                  options={SORTS.map((s) => ({ value: s, label: quoteSortLabel(type, s) }))}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={grid ? '리스트로 보기' : '격자로 보기'}
                  onPress={() => setGrid((v) => !v)}
                  style={styles.iconButton}>
                  <SymbolView
                    name={grid ? 'list.bullet' : 'square.grid.2x2'}
                    tintColor={colors.text}
                    size={18}
                  />
                </Pressable>
              </View>
            </>
          }
          ListEmptyComponent={
            <Text color="textSecondary" style={styles.empty}>
              아직 남긴 {type === 'movie' ? '대사가' : '문장이'} 없어요.
            </Text>
          }
          renderItem={({ item }) => (
            <View style={grid ? { flex: 1 / gridColumns } : undefined}>
              <QuoteCard
                text={item.text}
                theme={item.theme}
                memo={item.memo}
                footer={quoteFooter(type, item)}
                compact={grid}
                large={!grid}
                onPress={() => edit(item)}
                accessibilityHint="카드를 고쳐요"
              />
            </View>
          )}
        />
      )}
      <AddButton label={type === 'movie' ? '대사 추가' : '문장 추가'} onPress={add} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { marginTop: spacing.xxxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 120 },
  columns: { gap: spacing.md },
  webList: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  flex: { flex: 1 },
  iconButton: { width: hitSize, height: hitSize, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', marginTop: spacing.xxl },
});
