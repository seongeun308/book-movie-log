import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import { formatMonthDay } from '@/domain/detail';
import { dayCountLabel } from '@/domain/stats';
import type { IsoDate } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const GUTTER = spacing.lg;
const GAP = spacing.md;
/** 다음 카드가 살짝 보이게 남기는 폭 */
const PEEK = 36;

/**
 * 02 '지금 읽는 중 · 보는 중' — 같은 크기 카드 가로 슬라이드, 카드 단위로 멈춤.
 * 진행률 막대·현재 페이지 입력은 Phase 2(진행률, IMPLEMENTATION §5 #5) — 지금은 시작일·N일째.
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
      renderItem={({ item }) => <InProgressCard item={item} width={cardWidth} today={today} />}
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
  const since = item.statusDate ? `${formatMonthDay(item.statusDate)} 시작` : '시작일 없음';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="작품 상세로 가요"
      onPress={() => router.push(`/work/${item.workId}`)}
      style={({ pressed, hovered }: WebPressState) => [
        styles.card,
        {
          width,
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
        width={64}
        fallbackColor={item.palette?.[0]}
      />
      <View style={styles.body}>
        <StatusBadge type={item.type} status={item.status} round={item.latestRound} />
        <Text variant="bodyMedium" numberOfLines={2}>
          {item.title}
        </Text>
        {item.creators.length ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {item.creators.join(', ')}
          </Text>
        ) : null}
        <Text variant="small" color="textSecondary">
          {days ? `${since} · ${days}` : since}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -GUTTER },
  content: { paddingHorizontal: GUTTER },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: spacing.xs },
});
