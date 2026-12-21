import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useSlidingIndicator } from '@/components/motion/useSlidingIndicator';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (v: T) => void;
};

const PAD = 3;
const GAP = 2;

/**
 * 범위(전체/영화/책), 주/월/년, 캘린더⇄리스트 같은 상단 전환.
 * 선택 칸 배경은 하나만 두고 새 선택지로 미끄러져 옮겨 감 (칸 너비가 모두 같아 트랙 너비로 계산).
 */
export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const index = options.findIndex((o) => o.value === value);
  const n = options.length;
  const itemWidth = trackWidth > 0 ? (trackWidth - PAD * 2 - GAP * (n - 1)) / n : 0;
  const measured = itemWidth > 0;
  const indicator = useSlidingIndicator(
    index >= 0 ? value : null,
    measured && index >= 0 ? { x: PAD + index * (itemWidth + GAP), width: itemWidth } : null,
  );

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: colors.surface }]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.indicator, { backgroundColor: colors.elevated }, indicator]}
      />
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            // 너비를 재기 전 첫 그림에서만 칸 자체에 배경
            style={[styles.item, selected && !measured && { backgroundColor: colors.elevated }]}>
            <Text
              variant="caption"
              color={selected ? 'text' : 'textSecondary'}
              style={selected && styles.bold}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: PAD, borderRadius: radius.button, gap: GAP },
  indicator: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: 0,
    borderRadius: radius.button - PAD,
  },
  item: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button - PAD,
    paddingHorizontal: spacing.sm,
  },
  bold: { fontFamily: fonts.sansBold },
});
