import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { EmptyHint } from '@/components/EmptyHint';
import { RatingStars } from '@/components/RatingStars';
import { Text } from '@/components/Text';
import { formatRating } from '@/domain/rating';
import { plainBody } from '@/domain/review';
import { createdDate } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useAllReviews, type ReviewFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { SectionHeader } from './SectionHeader';

/** 홈에 보이는 리뷰 수 */
const SHOWN = 3;
const COVER = 72;

/**
 * W1 최근 리뷰 — 상자 없이 표지 옆에 내가 쓴 한 줄을 가장 크게, 작품 · 별점 · 날짜는 그 아래 작게.
 * 넓으면 나란히(적어도 폭을 고르게 나눔), 좁으면 세로로. 누르면 작품 상세.
 */
export function RecentReviews({ wide }: { wide: boolean }) {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, SHOWN) ?? [];

  return (
    <View style={styles.section}>
      <SectionHeader
        title="최근 리뷰"
        count={recent.length ? reviews.data?.length : undefined}
        link={recent.length ? '전체 보기' : undefined}
        onLink={() => router.push('/reviews')}
      />
      {recent.length ? (
        <View style={[styles.list, wide && styles.beside]}>
          {recent.map((r) => (
            <Review key={r.id} item={r} wide={wide} />
          ))}
        </View>
      ) : reviews.isPending ? null : (
        <EmptyHint
          text="아직 남긴 리뷰가 없어요. 다 보거나 읽은 작품에 쓸 수 있어요."
          action="리뷰 쓸 작품 고르기"
          onAction={() => router.push('/library')}
        />
      )}
    </View>
  );
}

function Review({ item, wide }: { item: ReviewFeedItem; wide: boolean }) {
  const { colors } = useTheme();
  const { work } = item;
  // 한 줄이 없으면 감상평 앞부분을 같은 자리에
  const line = item.hasSpoiler
    ? '스포일러가 있는 리뷰예요.'
    : item.oneLiner?.trim() || (item.body ? plainBody(item.body) : '');
  const title = item.round > 1 ? `${work.title} · ${item.round}회차` : work.title;
  const rating = item.rating != null ? `별점 ${formatRating(item.rating)}` : '';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${[title, rating, line].filter(Boolean).join(', ')} 상세`}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: work.id } })}
      style={({ hovered }: WebPressState) => [
        styles.review,
        wide && styles.flex,
        { opacity: hovered ? 0.7 : 1 },
      ]}>
      <View style={[styles.cover, { borderColor: colors.border }]}>
        <Cover
          uri={work.coverUrl}
          title={work.title}
          type={work.type}
          width={COVER}
          fallbackColor={work.palette?.[0]}
        />
      </View>
      <View style={styles.text}>
        {line ? (
          <Text
            variant="quote"
            color={item.hasSpoiler ? 'textSecondary' : 'text'}
            numberOfLines={2}>
            {line}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.rating}>
            {item.rating != null ? <RatingStars value={item.rating} size={12} /> : null}
            <Text variant="label" color="textSecondary">
              {createdDate(item.createdAt)}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  list: { gap: spacing.xl },
  beside: { flexDirection: 'row', gap: spacing.xxl },
  flex: { flex: 1, minWidth: 0 },
  review: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  cover: { borderWidth: 1, borderRadius: radius.cover, overflow: 'hidden' },
  text: { flex: 1, minWidth: 0, gap: spacing.sm },
  meta: { gap: spacing.xxs },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
