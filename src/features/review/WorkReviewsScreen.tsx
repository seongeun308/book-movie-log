import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { MenuButton } from '@/components/MenuButton';
import { Text } from '@/components/Text';
import { WebPageHead } from '@/components/WebPageHead';
import {
  REVIEW_SORT_LABEL,
  roundCounts,
  sortReviews,
  visibleReviews,
  type ReviewSort,
} from '@/domain/review';
import { useWorkDetail } from '@/queries/records';
import { useIsWideWeb } from '@/lib/responsive';
import { useWorkReviews } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { ReviewFull } from './ReviewCard';

const SORTS: ReviewSort[] = ['latest', 'oldest', 'ratingHigh', 'ratingLow', 'round'];

/** 04-1 리뷰 전체 보기 (작품별) — 회차 버튼 · 정렬, 감상평 펼침, 스포일러는 눌러서 보기 */
export function WorkReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const detail = useWorkDetail(id);
  const reviews = useWorkReviews(id);
  const [round, setRound] = useState<number | 'all'>('all');
  const [sort, setSort] = useState<ReviewSort>('latest');
  // 웹 1120px 틀: 펼친 감상평의 한 줄 길이를 제한
  const wide = useIsWideWeb();

  const all = visibleReviews(reviews.data ?? []);
  const counts = roundCounts(all);
  const list = sortReviews(round === 'all' ? all : all.filter((r) => r.round === round), sort);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: detail.data ? `${detail.data.work.title} 리뷰` : '리뷰',
          // 넓은 웹: 스택 헤더 대신 본문 틀 안의 머리 줄 (헤더 제목이 창 왼쪽 끝에 붙어서)
          headerShown: !wide,
        }}
      />
      {reviews.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : reviews.isError ? (
        <View style={styles.center}>
          <Text color="textSecondary">{reviews.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => reviews.refetch()} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, wide && styles.webContent]}
          ListHeaderComponent={
            <>
              {wide ? (
                <WebPageHead
                  backLabel={detail.data?.work.title ?? '작품'}
                  fallback={`/work/${id}`}
                  title="리뷰"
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
                  label={REVIEW_SORT_LABEL[sort]}
                  value={sort}
                  onChange={setSort}
                  options={SORTS.map((s) => ({ value: s, label: REVIEW_SORT_LABEL[s] }))}
                />
              </View>
            </>
          }
          ListEmptyComponent={
            <Text color="textSecondary" style={styles.empty}>
              아직 남긴 리뷰가 없어요.
            </Text>
          }
          renderItem={({ item }) => (
            <ReviewFull
              review={item}
              onEdit={() =>
                router.push({
                  pathname: '/review/[recordId]',
                  params: { recordId: item.recordId, workId: item.workId, reviewId: item.id },
                })
              }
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
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  webContent: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  flex: { flex: 1 },
  empty: { textAlign: 'center', marginTop: spacing.xxl },
});
