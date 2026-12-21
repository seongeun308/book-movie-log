import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Range = { min: number; max: number };

type Props = {
  value: Range;
  onChange: (v: Range) => void;
  lower: number;
  upper: number;
  step: number;
  /** 접근성 값 읽기 ("★ 3.5") */
  format?: (v: number) => string;
};

const THUMB = 28;

/**
 * 두 손잡이 범위 슬라이더 (16 평점 범위). 누른 곳에서 가까운 손잡이를 끌어 옴.
 * 끄는 동안은 화면에만 반영하고 손을 뗄 때 onChange 한 번 — 끄는 중 목록 개수를 매번 다시 세지 않게.
 */
export function RangeSlider({ value, onChange, lower, upper, step, format = String }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const active = useRef<'min' | 'max'>('min');
  const [drag, setDrag] = useState<Range | null>(null);
  const shown = drag ?? value;

  const usable = () => Math.max(1, width - THUMB);
  const toX = (v: number) => ((v - lower) / (upper - lower)) * usable();
  const toValue = (x: number) => {
    const raw = lower + ((x - THUMB / 2) / usable()) * (upper - lower);
    const snapped = Math.round(raw / step) * step;
    return Math.min(upper, Math.max(lower, snapped));
  };

  const move = (e: GestureResponderEvent, base: Range) => {
    const v = toValue(e.nativeEvent.locationX);
    return active.current === 'min'
      ? { min: Math.min(v, base.max), max: base.max }
      : { min: base.min, max: Math.max(v, base.min) };
  };

  const thumbA11y = (which: 'min' | 'max') => ({
    accessible: true,
    accessibilityRole: 'adjustable' as const,
    accessibilityLabel: which === 'min' ? '최소' : '최대',
    accessibilityValue: { text: format(value[which]) },
    accessibilityActions: [{ name: 'increment' as const }, { name: 'decrement' as const }],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => {
      const d = e.nativeEvent.actionName === 'increment' ? step : -step;
      const next = { ...value, [which]: Math.min(upper, Math.max(lower, value[which] + d)) };
      if (next.min <= next.max) onChange(next);
    },
  });

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // 시트 안에서 아래로 끌어 닫기보다 슬라이더가 먼저
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const x = e.nativeEvent.locationX - THUMB / 2;
        const dMin = Math.abs(x - toX(value.min));
        const dMax = Math.abs(x - toX(value.max));
        // 두 손잡이가 겹쳐 있으면 누른 쪽 방향으로
        active.current =
          dMin === dMax ? (x < toX(value.min) ? 'min' : 'max') : dMin < dMax ? 'min' : 'max';
        setDrag(move(e, value));
      }}
      onResponderMove={(e) => setDrag(move(e, value))}
      onResponderRelease={(e) => {
        const next = move(e, value);
        setDrag(null);
        if (next.min !== value.min || next.max !== value.max) onChange(next);
      }}
      onResponderTerminate={() => setDrag(null)}
      style={styles.root}>
      <View pointerEvents="none" style={[styles.track, { backgroundColor: colors.surface }]} />
      <View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            backgroundColor: colors.primary,
            left: toX(shown.min) + THUMB / 2,
            width: Math.max(0, toX(shown.max) - toX(shown.min)),
          },
        ]}
      />
      {(['min', 'max'] as const).map((which) => (
        <View
          key={which}
          {...thumbA11y(which)}
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: toX(shown[which]),
              backgroundColor: colors.card,
              borderColor: colors.borderStrong,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 44, justifyContent: 'center' },
  track: {
    position: 'absolute',
    left: THUMB / 2,
    right: THUMB / 2,
    height: 4,
    borderRadius: radius.pill,
  },
  fill: { position: 'absolute', height: 4, borderRadius: radius.pill },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
});
