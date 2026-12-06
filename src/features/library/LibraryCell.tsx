import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { roundBadge } from '@/domain/stats';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  item: WorkListItem;
  width: number;
  onPress: (item: WorkListItem) => void;
  onLongPress: (item: WorkListItem) => void;
};

/**
 * 10 · 11 단순 그리드 한 칸 — 포스터/표지 + 제목. 두 번 이상이면 "N회차" 배지,
 * '예정'은 반투명 + "볼 예정"/"읽을 예정" 스티커 (§4.5).
 */
export const LibraryCell = memo(function LibraryCell({ item, width, onPress, onLongPress }: Props) {
  const { colors } = useTheme();
  const badge = roundBadge(item.roundCount);
  const planned = item.status === 'planned';
  const status = statusLabel(item.type, item.status);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${status}${badge ? `, ${badge}` : ''}`}
      accessibilityHint="작품 상세로 가요. 길게 누르면 상태를 바꿔요"
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress(item)}
      style={({ pressed }) => [styles.cell, { width, opacity: pressed ? 0.75 : 1 }]}>
      <View>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={width}
          fallbackColor={item.palette?.[0]}
          dimmed={planned}
        />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: colors.overlay }]}>
            <Text variant="small" style={styles.badgeText}>
              {badge}
            </Text>
          </View>
        ) : null}
        {planned ? (
          <View
            style={[styles.sticker, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text variant="small">{status}</Text>
          </View>
        ) : null}
      </View>
      <Text variant="caption" numberOfLines={1} color={planned ? 'textSecondary' : 'text'}>
        {item.title}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  cell: { gap: spacing.xs, marginBottom: spacing.lg },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  badgeText: { color: '#FFFFFF' },
  sticker: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    transform: [{ rotate: '-4deg' }],
  },
});
