import { useRef, useState } from 'react';
import {
  Platform,
  Text as RNText,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { ratingFromPosition, starFills } from '@/domain/rating';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  value: number | null;
  /** 없으면 읽기 전용 */
  onChange?: (v: number) => void;
  size?: number;
};

/**
 * 0.5 단위 별점 (06). 왼쪽 절반 탭 = 0.5점, 좌우로 끌어서도 조절.
 * 드래그 중에는 화면에만 반영하고, 손을 뗄 때 onChange 한 번.
 */
export function RatingStars({ value, onChange, size = 28 }: Props) {
  const { colors } = useTheme();
  const width = useRef(0);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const shown = dragValue ?? value;
  const editable = !!onChange;

  const pick = (e: GestureResponderEvent) =>
    ratingFromPosition(e.nativeEvent.locationX, width.current);

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel="평점"
      accessibilityValue={{ text: shown ? `${shown}점` : '평점 없음' }}
      accessibilityActions={editable ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => {
        const cur = value ?? 0;
        if (e.nativeEvent.actionName === 'increment') onChange?.(Math.min(5, cur + 0.5));
        if (e.nativeEvent.actionName === 'decrement') onChange?.(Math.max(0.5, cur - 0.5));
      }}
      onLayout={(e: LayoutChangeEvent) => (width.current = e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => editable}
      onMoveShouldSetResponder={() => editable}
      onResponderGrant={(e) => setDragValue(pick(e))}
      onResponderMove={(e) => setDragValue(pick(e))}
      onResponderRelease={(e) => {
        const v = pick(e);
        setDragValue(null);
        onChange?.(v);
      }}
      onResponderTerminate={() => setDragValue(null)}
      style={styles.row}>
      {starFills(shown).map((fill, i) => (
        <View key={i} pointerEvents="none" style={{ width: size, height: size }}>
          {Platform.OS === 'ios' ? (
            <SymbolView
              name={IOS_STAR[fill]}
              tintColor={fill === 0 ? colors.starEmpty : colors.star}
              size={size}
            />
          ) : (
            // Material 'star' 는 웹에서 외곽선으로 그려져서, 글자 별을 반만 잘라 겹침
            <GlyphStar fill={fill} size={size} on={colors.star} off={colors.starEmpty} />
          )}
        </View>
      ))}
    </View>
  );
}

const IOS_STAR = { 1: 'star.fill', 0.5: 'star.leadinghalf.filled', 0: 'star.fill' } as const;

function GlyphStar({
  fill,
  size,
  on,
  off,
}: {
  fill: 0 | 0.5 | 1;
  size: number;
  on: string;
  off: string;
}) {
  const glyph = {
    fontSize: size,
    lineHeight: size * 1.1,
    width: size,
    textAlign: 'center',
  } as const;
  return (
    <View style={{ width: size, height: size }}>
      <RNText style={[glyph, { color: off }]}>★</RNText>
      <View style={[StyleSheet.absoluteFill, { width: size * fill, overflow: 'hidden' }]}>
        <RNText style={[glyph, { color: on }]}>★</RNText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'flex-start' },
});
