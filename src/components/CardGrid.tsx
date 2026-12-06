import { Children, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { gridColumns } from '@/domain/layout';
import { spacing } from '@/theme/tokens';

type Props = {
  children: ReactNode;
  /** 카드 최소 폭 — 이 폭이 들어가는 만큼 열을 채움 (CSS grid auto-fill 과 같은 규칙) */
  minItemWidth: number;
  gap?: number;
  /** 열 수 상한 (예: W3 문장 카드 3열) */
  maxColumns?: number;
  style?: StyleProp<ViewStyle>;
};

/** auto-fill 카드 그리드 (SCREENS §5) — 폭을 재서 열 수를 정하고, 마지막 줄도 같은 폭으로 둠 */
export function CardGrid({ children, minItemWidth, gap = spacing.lg, maxColumns, style }: Props) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const columns = gridColumns(width, minItemWidth, gap, maxColumns);
  const itemWidth = width > 0 ? (width - gap * (columns - 1)) / columns : undefined;

  return (
    <View onLayout={onLayout} style={[styles.grid, { gap }, style]}>
      {width > 0
        ? Children.toArray(children).map((child, i) => (
            <View key={i} style={{ width: itemWidth }}>
              {child}
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
});
