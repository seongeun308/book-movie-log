import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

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
import { numeric, radius, spacing } from '@/theme/tokens';

import { SectionHeader } from './SectionHeader';

/** 홈에 보이는 리뷰 줄 수 */
const ROWS = 5;

/**
 * W1 최근 리뷰 — 잡지 목차("Inside Issue")처럼 줄마다 갈래 · 큰 제목 · 한 줄.
 * 펼친 줄 하나만 표지 · 별점 · 감상평까지 보임. 접힌 줄을 누르면 펼치고, 펼친 줄을 누르면 작품 상세.
 * (올리기만으로 펼치면 위 줄이 접히며 아래 줄이 커서 밑으로 밀려 와 연달아 펼쳐짐 — 올리면 밝히기만)
 */
export function ReviewIssue({ wide }: { wide: boolean }) {
  const { colors } = useTheme();
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, ROWS) ?? [];
  // 펼친 줄 (-1 이면 모두 접힘)
  const [active, setActive] = useState(0);

  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <SectionHeader
        title="최근 리뷰"
        count={recent.length ? reviews.data?.length : undefined}
        link={recent.length ? '전체 보기' : undefined}
        onLink={() => router.push('/reviews')}
      />
      {recent.length ? (
        <View accessibilityRole="list">
          {recent.map((r, i) => (
            <Row
              key={r.id}
              item={r}
              open={i === active}
              wide={wide}
              onToggle={() => setActive(i === active ? -1 : i)}
            />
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

function Row({
  item,
  open,
  wide,
  onToggle,
}: {
  item: ReviewFeedItem;
  open: boolean;
  wide: boolean;
  /** 펼치기 · 접기 — 제목 말고 줄 어디를 눌러도 */
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  const { work } = item;
  const kind = `${work.type === 'movie' ? '영화' : '책'} · ${item.round}회차`;
  const line = item.hasSpoiler ? '스포일러가 있는 리뷰예요.' : item.oneLiner;
  const go = () => router.push({ pathname: '/work/[id]', params: { id: work.id } });
  const label = (
    <Text variant="small" style={{ color: open ? colors.accent : colors.textSecondary }}>
      {kind}
    </Text>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${work.title}, ${kind}${item.rating != null ? `, 별점 ${formatRating(item.rating)}` : ''}${line ? `. ${line}` : ''}`}
      accessibilityHint={open ? '리뷰를 접어요' : '리뷰를 펼쳐요'}
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      onPress={onToggle}
      style={({ hovered }: WebPressState) => [
        styles.row,
        { borderTopColor: colors.border },
        hovered && { backgroundColor: colors.surface },
      ]}>
      {wide ? <View style={styles.kindCol}>{label}</View> : null}
      <View style={styles.main}>
        {wide ? null : label}
        {open ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${work.title} 상세`}
            onPress={go}
            style={styles.titleLink}>
            {({ hovered }: WebPressState) => (
              <Text
                variant="title"
                numberOfLines={2}
                style={hovered ? styles.titleHover : undefined}>
                {`${work.title} ›`}
              </Text>
            )}
          </Pressable>
        ) : (
          <Text variant="bodyMedium" numberOfLines={1}>
            {work.title}
          </Text>
        )}
        {open ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.detail}>
            {item.rating != null ? (
              <View style={styles.rating}>
                <RatingStars value={item.rating} size={14} />
                <Text variant="caption" style={numeric}>
                  {formatRating(item.rating)}
                </Text>
              </View>
            ) : null}
            {line ? (
              <Text variant="quote" color={item.hasSpoiler ? 'textSecondary' : 'text'}>
                {line}
              </Text>
            ) : null}
            {!item.hasSpoiler && item.body ? (
              <Text variant="caption" color="textSecondary" numberOfLines={3}>
                {plainBody(item.body)}
              </Text>
            ) : null}
            <Text variant="small" color="textSecondary">
              {`${createdDate(item.createdAt)} · 제목을 누르면 작품으로`}
            </Text>
          </Animated.View>
        ) : null}
      </View>
      {open ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Cover
            uri={work.coverUrl}
            title={work.title}
            type={work.type}
            width={wide ? 132 : 72}
            fallbackColor={work.palette?.[0]}
          />
        </Animated.View>
      ) : wide && line ? (
        <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.sideLine}>
          {line}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleLink: { alignSelf: 'flex-start' },
  titleHover: { textDecorationLine: 'underline' },
  panel: {
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    marginHorizontal: -spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.button,
  },
  kindCol: { width: 96, paddingTop: spacing.sm },
  main: { flex: 1, gap: spacing.xs, minWidth: 0 },
  detail: { gap: spacing.sm, paddingTop: spacing.xs, maxWidth: 560 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sideLine: { width: 280, paddingTop: spacing.sm },
});
