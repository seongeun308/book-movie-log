import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { MenuButton } from '@/components/MenuButton';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import {
  matchesQuery,
  plainBody,
  REVIEW_SORT_LABEL,
  sortReviews,
  type ReviewSort,
} from '@/domain/review';
import type { SearchScope } from '@/domain/search';
import { useIsWideWeb } from '@/lib/responsive';
import { useAllReviews } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { ReviewFeedCard } from './ReviewCard';
import { ReviewsFeedWeb } from './ReviewsFeedWeb';
import { SCOPE_OPTIONS } from './scopeOptions';

const SORTS: ReviewSort[] = ['latest', 'oldest', 'ratingHigh', 'ratingLow'];
export { SCOPE_OPTIONS };

/** 19 리뷰 모아보기 · 넓은 웹은 W14 */
export function ReviewsFeedScreen() {
  const wide = useIsWideWeb();
  return wide ? <ReviewsFeedWeb /> : <ReviewsFeedMobile />;
}

/** 19 리뷰 모아보기 — 최신 등록순 피드, 전체/영화/책, 정렬, 리뷰 내용 검색 */
function ReviewsFeedMobile() {
  const { colors } = useTheme();
  const reviews = useAllReviews();
  const [scope, setScope] = useState<SearchScope>('all');
  const [sort, setSort] = useState<ReviewSort>('latest');
  const [query, setQuery] = useState('');

  const list = sortReviews(
    (reviews.data ?? []).filter(
      (r) =>
        (scope === 'all' || r.work.type === scope) &&
        // 스포일러 리뷰도 내 글이라 검색은 되지만, 카드에서는 가려 둠
        matchesQuery([r.work.title, r.oneLiner, r.body ? plainBody(r.body) : null], query),
    ),
    sort,
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: '리뷰 모아보기',
          // 웹에서 넓게(W14, 헤더 숨김) 열었다 좁힌 경우에도 헤더가 돌아오게
          headerShown: true,
          headerSearchBarOptions: {
            placeholder: '제목·리뷰 내용 검색',
            hideWhenScrolling: false,
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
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
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.header}>
              <Segmented options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
              <View style={styles.toolbar}>
                <Text variant="caption" color="textSecondary" style={styles.flex}>
                  리뷰 {list.length}개
                </Text>
                <MenuButton
                  title="정렬"
                  label={REVIEW_SORT_LABEL[sort]}
                  value={sort}
                  onChange={setSort}
                  options={SORTS.map((s) => ({ value: s, label: REVIEW_SORT_LABEL[s] }))}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <Text color="textSecondary" style={styles.empty}>
              {query.trim()
                ? '검색 결과가 없어요.'
                : '아직 남긴 리뷰가 없어요.\n완료한 작품의 상세 화면에서 리뷰를 써 보세요.'}
            </Text>
          }
          renderItem={({ item }) => (
            <ReviewFeedCard item={item} onPress={() => router.push(`/work/${item.work.id}`)} />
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
  header: { gap: spacing.md, marginBottom: spacing.xs },
  toolbar: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  empty: { textAlign: 'center', marginTop: spacing.xxl, lineHeight: 22 },
});
