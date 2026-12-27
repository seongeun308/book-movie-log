import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  PixelRatio,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { EmptyHint } from '@/components/EmptyHint';
import { RatingStars } from '@/components/RatingStars';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { sharpCoverUrl } from '@/domain/cover';
import { carouselSlots } from '@/domain/layout';
import { formatRating } from '@/domain/rating';
import { plainBody } from '@/domain/review';
import { createdDate } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useAllReviews, type ReviewFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { duration } from '@/theme/motion';
import { fonts, hitSize, radius, shadow, spacing } from '@/theme/tokens';

import { SectionHeader } from './SectionHeader';

/** 홈에서 넘겨 보는 리뷰 수 — 나머지는 "전체 보기" */
const SHOWN = 8;
/** 가운데 카드 한 변 · 좁은 화면에서 양옆 카드가 비치는 폭 */
const CARD = 360;
const PEEK = 28;
/** 양옆 카드 크기 비율 · 카드 사이 */
const SIDE_SCALE = 0.89;
const GAP = spacing.xl;
/** 이만큼 밀면 넘김 */
const SWIPE = 40;

/** 손가락 자리 — 웹의 터치 이벤트는 좌표가 changedTouches 안에만 있음 */
const fingerAt = (e: GestureResponderEvent) => {
  const t = e.nativeEvent.changedTouches[0] ?? e.nativeEvent;
  return { x: t.pageX, y: t.pageY };
};

/**
 * W1 최근 리뷰 — 한 장씩 넘겨 보는 카드. 가운데 카드만 크고 또렷하고 양옆은 작고 옅음.
 * 작품 표지를 가득 깔고 아래 어두운 자리에 내가 쓴 한 줄 · 작품 · 별점.
 * ‹ › · 옆 카드 누르기 · 손가락으로 밀기로 넘기고, 가운데 카드를 누르면 작품 상세. 저절로 넘어가지 않음.
 */
export function RecentReviews() {
  const { colors } = useTheme();
  const reviews = useAllReviews();
  const recent = reviews.data?.slice(0, SHOWN) ?? [];
  const count = recent.length;
  const [pos, setPos] = useState(0);
  const [width, setWidth] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const loops = count >= 3;
  // 리뷰를 지워 줄어들었을 때도 있는 자리로
  const at = loops ? pos : Math.min(Math.max(pos, 0), Math.max(count - 1, 0));
  const index = count ? ((at % count) + count) % count : 0;
  const canGo = (dir: 1 | -1) => loops || (at + dir >= 0 && at + dir < count);
  const go = (dir: number) => {
    if (loops || (at + dir >= 0 && at + dir < count)) setPos(at + dir);
  };
  const size = Math.min(CARD, width - (count > 1 ? PEEK * 2 : 0));

  const onTouchEnd = (e: GestureResponderEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const to = fingerAt(e);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  };

  return (
    <View style={styles.section}>
      <SectionHeader
        title="최근 리뷰"
        count={count ? reviews.data?.length : undefined}
        link={count ? '전체 보기' : undefined}
        onLink={() => router.push('/reviews')}
      />
      {count ? (
        <View
          role="region"
          aria-label="최근 리뷰 넘겨 보기"
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={styles.carousel}>
          {width > 0 ? (
            <>
              <View
                style={[styles.stage, { height: size }]}
                onTouchStart={(e) => {
                  touch.current = fingerAt(e);
                }}
                onTouchEnd={onTouchEnd}>
                {carouselSlots(at, count).map((s) => (
                  <ReviewCard
                    key={s.pos}
                    item={recent[s.index]}
                    size={size}
                    offset={s.offset}
                    left={(width - size) / 2}
                    onStep={go}
                  />
                ))}
                {([-1, 1] as const).map((dir) =>
                  canGo(dir) ? (
                    <Arrow
                      key={dir}
                      dir={dir}
                      left={width / 2 + (dir * size) / 2 - hitSize / 2}
                      onPress={() => go(dir)}
                    />
                  ) : null,
                )}
              </View>
              {count > 1 ? (
                <View
                  accessible
                  role="status"
                  aria-label={`리뷰 ${count}개 중 ${index + 1}번째`}
                  style={styles.dots}>
                  {recent.map((r, i) => (
                    <View
                      key={r.id}
                      style={[
                        styles.dot,
                        { backgroundColor: i === index ? colors.text : colors.starEmpty },
                      ]}
                    />
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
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

function ReviewCard({
  item,
  size,
  offset,
  left,
  onStep,
}: {
  item: ReviewFeedItem;
  size: number;
  /** 가운데에서 몇 칸 떨어졌는지 (0 이 가운데) */
  offset: number;
  left: number;
  onStep: (dir: number) => void;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const { work } = item;
  const center = offset === 0;
  // 한 줄이 없으면 감상평 앞부분을 같은 자리에
  const line = item.hasSpoiler
    ? '스포일러가 있는 리뷰예요'
    : item.oneLiner?.trim() || (item.body ? plainBody(item.body) : '');
  const title = item.round > 1 ? `${work.title} · ${item.round}회차` : work.title;
  const rating = item.rating != null ? `별점 ${formatRating(item.rating)}` : '';
  // 옆 카드는 가운데를 기준으로 줄어들어, 줄어든 폭만큼 안으로 당겨야 사이가 고름
  const side = size * SIDE_SCALE;
  const step = Math.abs(offset);
  const x = center ? 0 : Math.sign(offset) * ((size + side) / 2 + GAP + (step - 1) * (side + GAP));
  return (
    <Pressable
      accessibilityRole={center ? 'link' : undefined}
      accessibilityLabel={`${[title, rating, line].filter(Boolean).join(', ')} 상세`}
      // 옆 카드는 미리보기 — 키보드 · 스크린 리더는 화살표로 넘김
      aria-hidden={!center}
      tabIndex={center ? 0 : -1}
      onPress={() =>
        center
          ? router.push({ pathname: '/work/[id]', params: { id: work.id } })
          : onStep(Math.sign(offset))
      }
      style={[
        styles.card,
        {
          left,
          width: size,
          height: size,
          backgroundColor: work.palette?.[0] ?? colors[work.type],
          opacity: center ? 1 : 0.4,
          transform: [{ translateX: x }, { scale: center ? 1 : SIDE_SCALE }],
          transitionProperty: 'transform, opacity',
          transitionDuration: reduced ? '0ms' : `${duration.stage}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        } as ViewStyle,
      ]}>
      {work.coverUrl ? (
        <Image
          source={{ uri: sharpCoverUrl(work.coverUrl, size * PixelRatio.get()) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="top"
          cachePolicy="disk"
          draggable={false}
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <View style={styles.text}>
        {line ? (
          <Text variant="title" color="onOverlay" numberOfLines={3} style={styles.line}>
            {line}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Text variant="caption" color="onOverlay" numberOfLines={1} style={styles.work}>
            {title}
          </Text>
          {item.rating != null ? <RatingStars value={item.rating} size={12} /> : null}
          <Text variant="label" color="onOverlaySoft">
            {createdDate(item.createdAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function Arrow({ dir, left, onPress }: { dir: 1 | -1; left: number; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? '이전 리뷰' : '다음 리뷰'}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.arrow,
        {
          left,
          backgroundColor: hovered ? colors.tint : colors.elevated,
          boxShadow: shadow.float,
        } as ViewStyle,
      ]}>
      <SymbolView
        name={dir < 0 ? 'chevron.left' : 'chevron.right'}
        size={18}
        tintColor={colors.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  carousel: { gap: spacing.lg },
  stage: { overflow: 'hidden', touchAction: 'pan-y' } as ViewStyle,
  card: { position: 'absolute', top: 0, borderRadius: radius.card, overflow: 'hidden' },
  // 위쪽 표지는 그대로, 글자가 놓이는 아래만 어둡게 — 흰 표지에서도 흰 글자가 읽히게
  shade: {
    backgroundImage:
      'linear-gradient(to bottom, rgba(0,0,0,0) 25%, rgba(0,0,0,0.8) 65%, rgba(0,0,0,0.95) 100%)',
  } as ViewStyle,
  text: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.xl,
    gap: spacing.sm,
  },
  // 내가 쓴 글은 명조 — 표지 위라 가는 굵기 대신 굵은 명조
  line: { fontFamily: fonts.serifBold },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  work: { flexShrink: 1 },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -hitSize / 2,
    width: hitSize,
    height: hitSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
});
