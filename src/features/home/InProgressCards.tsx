import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Reveal } from '@/components/motion/Reveal';
import { Text } from '@/components/Text';
import { formatMonthDay } from '@/domain/detail';
import { readingProgress } from '@/domain/progress';
import { dayCountLabel } from '@/domain/stats';
import type { IsoDate } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import { ProgressBar } from '@/features/progress/ProgressBar';
import { openProgress } from '@/features/progress/openProgress';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const GUTTER = spacing.lg;
const GAP = spacing.md;
/** 다음 카드가 살짝 보이게 남기는 폭 */
const PEEK = 36;
const COVER = 64;
/** 카드 아래 진행률 줄 높이 */
const PROGRESS_ROW = 30;

/**
 * 02 '지금 읽는 중 · 보는 중' — 같은 크기 카드 가로 슬라이드, 카드 단위로 멈춤.
 * 책은 진행률 막대(현재 페이지 / 판본 쪽수) — 누르면 현재 페이지 입력 (SCREENS 02).
 */
export function InProgressCards({ items, today }: { items: WorkListItem[]; today: IsoDate }) {
  const { width } = useWindowDimensions();
  const single = items.length === 1;
  const cardWidth = single ? width - GUTTER * 2 : width - GUTTER * 2 - PEEK;
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(i) => i.workId}
      renderItem={({ item, index }) => (
        <Reveal index={index}>
          <InProgressCard item={item} width={cardWidth} today={today} />
        </Reveal>
      )}
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + GAP}
      decelerationRate="fast"
      disableIntervalMomentum
      scrollEnabled={!single}
      style={styles.bleed}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={Separator}
    />
  );
}

function Separator() {
  return <View style={{ width: GAP }} />;
}

/** 진행 중 카드 한 장 — 폭을 주지 않으면 부모 폭(웹 W1 3열 그리드) */
export function InProgressCard({
  item,
  width,
  today,
}: {
  item: WorkListItem;
  width?: number;
  today: IsoDate;
}) {
  const { colors } = useTheme();
  const days = dayCountLabel(item.statusDate, today);
  // 묶음 이름이 이미 "읽는 중 · 보는 중"이라 상태 배지는 두지 않음 — 2회차부터만 회차를 적음
  const since = item.statusDate ? `${formatMonthDay(item.statusDate)} 시작` : '시작일 없음';
  const isBook = item.type === 'book';
  const progress = isBook ? readingProgress(item.currentPage, item.pageCount) : null;
  return (
    // 진행률 버튼을 카드 버튼 안에 넣지 않음 (웹: button 안 button 금지) — 카드 아래쪽에 겹쳐 둠
    <View style={[styles.wrap, { width }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="작품 상세로 가요"
        onPress={() => router.push(`/work/${item.workId}`)}
        style={({ pressed, hovered }: WebPressState) => [
          styles.card,
          isBook && styles.cardWithProgress,
          {
            ...(hovered ? { borderColor: colors.borderStrong } : null),
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={COVER}
          fallbackColor={item.palette?.[0]}
        />
        <View style={styles.body}>
          <Text variant="bodyMedium" numberOfLines={2}>
            {item.title}
          </Text>
          {item.creators.length ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {item.creators.join(', ')}
            </Text>
          ) : null}
          <Text variant="small" color="textSecondary">
            {[since, days, item.latestRound > 1 ? `${item.latestRound}회차` : '']
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </Pressable>
      {isBook ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={progress ? undefined : '현재 페이지 적기'}
          accessibilityHint="지금 읽고 있는 쪽을 적어요"
          hitSlop={6}
          onPress={() => openProgress(item.workId, item.latestRecordId)}
          style={({ pressed }: WebPressState) => [styles.progress, pressed && styles.pressed]}>
          {progress ? (
            <ProgressBar progress={progress} />
          ) : (
            <Text variant="small" color="book" style={styles.addPage}>
              + 현재 페이지
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -GUTTER },
  content: { paddingHorizontal: GUTTER },
  wrap: { position: 'relative' },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: spacing.xs },
  cardWithProgress: { paddingBottom: spacing.md + PROGRESS_ROW },
  progress: {
    position: 'absolute',
    left: spacing.md + COVER + spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    minHeight: PROGRESS_ROW - spacing.xs,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  addPage: { textDecorationLine: 'underline' },
});
