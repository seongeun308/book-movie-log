import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BodyText } from '@/components/BodyText';
import { Cover } from '@/components/Cover';
import { RatingStars } from '@/components/RatingStars';
import { Text } from '@/components/Text';
import { formatRating } from '@/domain/rating';
import { plainBody, type ReviewItem } from '@/domain/review';
import { openExport } from '@/features/export/openExport';
import { createdDate } from '@/lib/date';
import type { ReviewFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

function RatingLine({ rating }: { rating: number | null }) {
  if (rating === null) return null;
  return (
    <View style={styles.row}>
      <RatingStars value={rating} size={14} />
      <Text variant="caption">{formatRating(rating)}</Text>
    </View>
  );
}

/** 04 상세 — 평점 · 한 줄 · 감상평 1줄 · 작성일. 누르면 고치기 */
export function ReviewRow({ review, onPress }: { review: ReviewItem; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="리뷰를 고쳐요"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row2,
        { borderColor: colors.border, backgroundColor: pressed ? colors.surface : 'transparent' },
      ]}>
      <RatingLine rating={review.rating} />
      {review.oneLiner ? <Text variant="bodyMedium">{review.oneLiner}</Text> : null}
      {review.body ? (
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {review.hasSpoiler ? '스포일러가 있는 감상평' : plainBody(review.body)}
        </Text>
      ) : null}
      <Text variant="small" color="textSecondary">
        {createdDate(review.createdAt)}
      </Text>
    </Pressable>
  );
}

/** 04-1 — 감상평 펼침, 스포일러는 가려 두고 눌러서 보기 */
export function ReviewFull({ review, onEdit }: { review: ReviewItem; onEdit: () => void }) {
  const { colors } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const masked = review.hasSpoiler && !revealed;
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.row}>
        <Text variant="small" color="textSecondary" style={styles.flex}>
          {review.round}회차 · {createdDate(review.createdAt)}
        </Text>
        <View style={styles.links}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이미지로 내보내기"
            style={styles.link}
            onPress={() => openExport(review.workId, 'review', { reviewId: review.id })}>
            <Text variant="caption" color="textSecondary">
              내보내기
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="리뷰 고치기"
            style={styles.link}
            onPress={onEdit}>
            <Text variant="caption" color="textSecondary">
              수정
            </Text>
          </Pressable>
        </View>
      </View>
      <RatingLine rating={review.rating} />
      {masked ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="스포일러가 있는 리뷰. 눌러서 보기"
          onPress={() => setRevealed(true)}
          style={[styles.spoiler, { backgroundColor: colors.surface }]}>
          <Text variant="caption" color="textSecondary">
            스포일러가 있어요 · 눌러서 보기
          </Text>
        </Pressable>
      ) : (
        <>
          {review.oneLiner ? <Text variant="bodyMedium">{review.oneLiner}</Text> : null}
          {review.body ? <BodyText>{review.body}</BodyText> : null}
        </>
      )}
    </View>
  );
}

/** 19 — 표지 · 제목 · 회차 평점 · 종류·회차·작성일 · 한 줄 · 감상평 2줄. 누르면 작품 상세 */
export function ReviewFeedCard({ item, onPress }: { item: ReviewFeedItem; onPress: () => void }) {
  const { colors } = useTheme();
  const { work } = item;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="작품 상세로 가요"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.feedCard,
        { backgroundColor: colors.card, opacity: pressed ? 0.85 : 1 },
      ]}>
      <Cover
        uri={work.coverUrl}
        title={work.title}
        type={work.type}
        width={56}
        fallbackColor={work.palette?.[0]}
      />
      <View style={[styles.flex, styles.feedBody]}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {work.title}
        </Text>
        <RatingLine rating={item.rating} />
        <Text variant="small" color="textSecondary">
          {work.type === 'movie' ? '영화' : '책'} · {item.round}회차 · {createdDate(item.createdAt)}
        </Text>
        {item.hasSpoiler ? (
          <Text variant="caption" color="textSecondary">
            스포일러가 있는 리뷰예요.
          </Text>
        ) : (
          <>
            {item.oneLiner ? <Text variant="body">{item.oneLiner}</Text> : null}
            {item.body ? (
              <Text variant="caption" color="textSecondary" numberOfLines={2}>
                {plainBody(item.body)}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  links: { flexDirection: 'row', gap: spacing.lg },
  // 누르는 영역 44 — 웹은 hitSlop 이 안 먹어 실제 크기로 키우고, 늘어난 만큼 바깥 여백을 당김
  link: { minHeight: hitSize, marginVertical: -spacing.md, justifyContent: 'center' },
  flex: { flex: 1 },
  row2: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.button,
  },
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.sm },
  feedCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  feedBody: { gap: spacing.xs },
  spoiler: {
    minHeight: 44,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
