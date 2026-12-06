import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { roundBadge } from '@/domain/stats';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { isWeb, type WebPressState } from '@/lib/responsive';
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
  // 웹: 칸에 마우스를 올리거나 키보드로 오면 상태 바꾸기 버튼을 보임
  const [active, setActive] = useState(false);
  const badge = roundBadge(item.roundCount);
  const planned = item.status === 'planned';
  const status = statusLabel(item.type, item.status);
  return (
    <View style={[styles.cell, { width }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${status}${badge ? `, ${badge}` : ''}`}
        accessibilityHint={
          isWeb ? '작품 상세로 가요' : '작품 상세로 가요. 길게 누르면 상태를 바꿔요'
        }
        onPress={() => onPress(item)}
        onLongPress={() => onLongPress(item)}
        onHoverIn={isWeb ? () => setActive(true) : undefined}
        onHoverOut={isWeb ? () => setActive(false) : undefined}
        onFocus={isWeb ? () => setActive(true) : undefined}
        onBlur={isWeb ? () => setActive(false) : undefined}
        style={({ pressed }) => [styles.press, { opacity: pressed ? 0.75 : 1 }]}>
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
              style={[
                styles.sticker,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}>
              <Text variant="small">{status}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" numberOfLines={1} color={planned ? 'textSecondary' : 'text'}>
          {item.title}
        </Text>
      </Pressable>
      {/* 웹은 길게 누르기를 잘 안 씀 → 표지 위 상태 바꾸기 버튼 (버튼 안에 버튼을 둘 수 없어 형제로) */}
      {isWeb ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title} 상태 바꾸기`}
          onPress={() => onLongPress(item)}
          style={(s: WebPressState) => [
            styles.statusButton,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              opacity: active || s.hovered || s.focused ? 1 : 0,
            },
          ]}>
          <SymbolView name="ellipsis" tintColor={colors.text} size={16} />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  cell: { marginBottom: spacing.lg },
  press: { gap: spacing.xs },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  badgeText: { color: '#FFFFFF' },
  statusButton: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
