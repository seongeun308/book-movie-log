import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useSlidingIndicator } from '@/components/motion/useSlidingIndicator';
import { outlineButton } from '@/theme/buttons';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (v: T) => void;
};

/** 바깥 선 두께 — 고른 칸의 진한 선이 이 선 위에 겹침 */
const LINE = 1;

/**
 * 범위(전체/영화/책), 주/월/년, 캘린더⇄리스트 같은 상단 전환.
 * 회색 상자 없이 얇은 선 안에서, 고른 칸만 진한 선과 굵은 글자로 표시.
 * 진한 선은 하나만 두고 새 선택지로 미끄러져 옮겨 감 (칸 너비가 모두 같아 트랙 너비로 계산).
 */
export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const index = options.findIndex((o) => o.value === value);
  const n = options.length;
  const itemWidth = trackWidth > 0 ? (trackWidth - LINE * 2) / n : 0;
  const measured = itemWidth > 0;
  const indicator = useSlidingIndicator(
    index >= 0 ? value : null,
    measured && index >= 0 ? { x: index * itemWidth - LINE, width: itemWidth + LINE * 2 } : null,
  );

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.track, outlineButton(colors)]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.indicator, { borderColor: colors.text }, indicator]}
      />
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={styles.item}>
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
  track: { flexDirection: 'row', borderRadius: radius.button },
  indicator: {
    position: 'absolute',
    top: -LINE,
    bottom: -LINE,
    left: 0,
    borderWidth: LINE,
    borderRadius: radius.button,
  },
  item: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  bold: { fontFamily: fonts.sansBold },
});
