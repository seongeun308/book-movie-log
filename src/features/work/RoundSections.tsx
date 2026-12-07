import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { QuoteCard } from '@/components/QuoteCard';
import { Text } from '@/components/Text';
import { quotesForRound } from '@/domain/quote';
import { reviewEmptyText, reviewsForRound } from '@/domain/review';
import { canWriteReview } from '@/domain/status';
import { quoteFooter } from '@/features/quote/quoteFooter';
import { ReviewRow } from '@/features/review/ReviewCard';
import type { RoundRecord, WorkInfo } from '@/queries/records';
import { useWorkQuotes, useWorkReviews } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { openNewQuote } from '@/features/quote/openNewQuote';

type Props = { work: WorkInfo; selected: RoundRecord };

/** 04 회차별 리뷰 — 선택한 회차 리뷰만 최신순. "+ 쓰기"(완료일 때), "전체 리뷰 보기" → 04-1 */
export function RoundReviews({ work, selected }: Props) {
  const reviews = useWorkReviews(work.id);
  const all = reviews.data ?? [];
  const list = reviewsForRound(all, selected.id);
  const hiddenCount = all.filter((r) => r.recordId === selected.id && r.hidden).length;
  const total = all.filter((r) => !r.hidden).length;
  const writable = canWriteReview(selected.status);
  const write = () =>
    router.push({
      pathname: '/review/[recordId]',
      params: { recordId: selected.id, workId: work.id },
    });

  return (
    <SectionCard
      title="리뷰"
      action={writable ? { label: '+ 쓰기', onPress: write } : undefined}
      more={
        total > 0
          ? {
              label: `전체 리뷰 보기 (${total})`,
              onPress: () => router.push(`/work/${work.id}/reviews`),
            }
          : undefined
      }
      loading={reviews.isPending}
      error={reviews.isError ? reviews.error.message : null}>
      {list.length ? (
        list.map((r) => (
          <ReviewRow
            key={r.id}
            review={r}
            onPress={() =>
              router.push({
                pathname: '/review/[recordId]',
                params: { recordId: r.recordId, workId: work.id, reviewId: r.id },
              })
            }
          />
        ))
      ) : (
        <EmptyLine
          text={reviewEmptyText(selected.status, hiddenCount)}
          action={writable ? { label: '리뷰 쓰기', onPress: write } : undefined}
        />
      )}
    </SectionCard>
  );
}

/** 04 회차별 문장 카드 — 선택한 회차 카드만 최신순으로 쌓기. "+ 추가" → 13, "전체 카드 보기" → 04-2 */
export function RoundQuotes({ work, selected }: Props) {
  const quotes = useWorkQuotes(work.id);
  const all = quotes.data ?? [];
  const list = quotesForRound(all, selected.id);
  const noun = work.type === 'movie' ? '대사' : '문장';
  const add = () => openNewQuote(work.id, work.type, selected.id);

  return (
    <SectionCard
      title={work.type === 'movie' ? '대사·장면' : '문장'}
      action={{ label: '+ 추가', onPress: add }}
      more={
        all.length > 0
          ? {
              label: `전체 카드 보기 (${all.length})`,
              onPress: () => router.push(`/work/${work.id}/quotes`),
            }
          : undefined
      }
      loading={quotes.isPending}
      error={quotes.isError ? quotes.error.message : null}>
      {list.length ? (
        list.map((q) => (
          <QuoteCard
            key={q.id}
            text={q.text}
            theme={q.theme}
            memo={q.memo}
            footer={quoteFooter(work.type, q, false)}
            onPress={() =>
              router.push({ pathname: '/quote/new', params: { workId: work.id, quoteId: q.id } })
            }
            accessibilityHint="카드를 고쳐요"
          />
        ))
      ) : (
        <EmptyLine
          text={`이 회차에 남긴 ${work.type === 'movie' ? '대사가' : '문장이'} 없어요.`}
          action={{ label: `첫 ${noun} 남기기`, onPress: add }}
        />
      )}
    </SectionCard>
  );
}

type Action = { label: string; onPress: () => void };

function SectionCard({
  title,
  action,
  more,
  loading,
  error,
  children,
}: {
  title: string;
  action?: Action;
  more?: Action;
  loading: boolean;
  error: string | null;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.head}>
        <Text variant="heading" style={styles.flex}>
          {title}
        </Text>
        {action ? <LinkButton {...action} strong /> : null}
      </View>
      {loading ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : error ? (
        <Text variant="caption" color="textSecondary">
          {error}
        </Text>
      ) : (
        children
      )}
      {more && !loading ? (
        <Pressable
          accessibilityRole="button"
          onPress={more.onPress}
          style={({ pressed }) => [
            styles.more,
            { borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 },
          ]}>
          <Text variant="caption" color="textSecondary">
            {more.label} ›
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function EmptyLine({ text, action }: { text: string; action?: Action }) {
  return (
    <View style={styles.empty}>
      <Text variant="caption" color="textSecondary">
        {text}
        {action ? ' · ' : ''}
      </Text>
      {action ? <LinkButton {...action} /> : null}
    </View>
  );
}

function LinkButton({ label, onPress, strong }: Action & { strong?: boolean }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress}>
      <Text variant={strong ? 'bodyMedium' : 'caption'} style={styles.link}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  more: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  link: { textDecorationLine: 'underline' },
});
