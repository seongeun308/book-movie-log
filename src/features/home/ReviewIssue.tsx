import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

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
import { glass, numeric, radius, spacing } from '@/theme/tokens';

import { GlassPanel } from './GlassPanel';
import { SectionHeader } from './SectionHeader';

/** 홈에 보이는 리뷰 줄 수 */
const ROWS = 5;

/**
 * W1 최근 리뷰 — 상자 없이 줄마다 갈래 · 큰 제목 · 한 줄.
 * 펼친 줄 하나만 거의 흰 유리판 위에 표지 · 별점 · 감상평까지 보임. 접힌 줄을 누르면 펼치고, 펼친 줄을 누르면 작품 상세.
 * (올리기만으로 펼치면 위 줄이 접히며 아래 줄이 커서 밑으로 밀려 와 연달아 펼쳐짐 — 올리면 밝히기만)
 */
export function ReviewIssue({ wide }: { wide: boolean }) {
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, ROWS) ?? [];
  // 펼친 줄 (-1 이면 모두 접힘)
  const [active, setActive] = useState(0);

  return (
    // 상자 없이 줄만 — 펼친 줄은 내용이 위에서 아래로 내려오며 나타남(필름이 한 칸 넘어가듯)
    // 줄 높이 자체를 애니메이션하면 웹에서 글자가 늘어나 보여서 내용만 움직임
    <View style={styles.panel}>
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
  const { colors, scheme } = useTheme();
  const { work } = item;
  const kind = `${work.type === 'movie' ? '영화' : '책'} · ${item.round}회차`;
  const line = item.hasSpoiler ? '스포일러가 있는 리뷰예요.' : item.oneLiner;
  const go = () => router.push({ pathname: '/work/[id]', params: { id: work.id } });
  const label = (
    <Text variant="label" style={{ color: open ? colors.accent : colors.textSecondary }}>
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
        // 접힌 줄 — 줄 선 대신 테두리 안쪽 그늘로 살짝 눌린 홈
        !open && [
          styles.closedRow,
          { boxShadow: glass[scheme].inset } as ViewStyle,
          hovered && { backgroundColor: colors.tint },
        ],
        open && styles.openRow,
      ]}>
      {open ? (
        // 크게 보기 — 거의 흰 유리판. 뒤에 표지를 흐려 깔아 가장자리로만 색이 살짝 번짐
        <Animated.View entering={FadeIn.duration(320)} style={StyleSheet.absoluteFill}>
          <GlassPanel
            coverUri={work.coverUrl}
            color={colors.card}
            veil={glass[scheme].veilWhite}
            edge
            fade
            style={StyleSheet.absoluteFill}>
            {null}
          </GlassPanel>
        </Animated.View>
      ) : null}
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
          <Animated.View entering={FadeInDown.duration(320)} style={styles.detail}>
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
            <Text variant="label" color="textSecondary">
              {createdDate(item.createdAt)}
            </Text>
          </Animated.View>
        ) : null}
      </View>
      {open ? (
        <Animated.View entering={FadeInDown.duration(320).delay(60)}>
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
  panel: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.card,
  },
  closedRow: { marginVertical: spacing.xs },
  // 유리판 — 아래로 갈수록 바탕에 스며듦
  openRow: {
    paddingVertical: spacing.xl,
    marginVertical: spacing.xs,
    overflow: 'hidden',
  },
  kindCol: { width: 96, paddingTop: spacing.sm },
  main: { flex: 1, gap: spacing.xs, minWidth: 0 },
  detail: { gap: spacing.sm, paddingTop: spacing.xs, maxWidth: 560 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sideLine: { width: 280, paddingTop: spacing.sm },
});
