import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { railEdges, railTarget } from '@/domain/layout';
import { isWeb, type WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { SymbolView } from './Symbol';

/** 버튼 동그라미 */
const BUTTON = 40;

type Props = {
  /** 스크린 리더용 목록 이름 — "최근에 본 것 · 읽은 것" */
  label: string;
  /** 한 칸 폭 — 버튼이 칸 단위로 넘기는 데 씀 */
  itemWidth: number;
  gap?: number;
  /** 버튼을 맞출 높이(표지 높이) — 표지 가운데에 오게 */
  coverHeight: number;
  /** 양옆으로 넘쳐 보일 폭 — 그림자가 잘리지 않고, 다음 칸이 여백까지 이어지게 */
  bleed?: number;
  /** 위아래로 넘쳐 그려지는 것(그림자 · 번짐)이 잘리지 않을 자리. 배치에는 영향 없음 */
  spill?: number;
  children: ReactNode;
};

/**
 * 작품을 한 줄로 늘어놓고 옆으로 넘기는 목록.
 * 웹은 넘칠 때만 양옆에 ‹ › 버튼(그쪽에 더 있을 때만 보임) — 마우스로도 넘길 수 있게.
 * 트랙패드 · 손가락으로 미는 것은 그대로 되고, 앱(iOS)은 버튼 없이 밀기만.
 */
export function Rail({
  label,
  itemWidth,
  gap = spacing.md,
  coverHeight,
  bleed = spacing.lg,
  spill = 0,
  children,
}: Props) {
  const reduced = useReducedMotion();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [x, setX] = useState(0);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const { prev, next } = railEdges(x, view, content);

  const go = (dir: 1 | -1) =>
    ref.current?.scrollTo({
      x: railTarget({
        x,
        view: view - bleed * 2,
        max: content - view,
        stride: itemWidth + gap,
        gap,
        dir,
      }),
      animated: !reduced,
    });

  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        accessibilityLabel={label}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={isWeb ? (e) => setX(e.nativeEvent.contentOffset.x) : undefined}
        onLayout={(e) => setView(e.nativeEvent.layout.width)}
        onContentSizeChange={setContent}
        style={{ marginHorizontal: -bleed, marginVertical: -spill }}
        contentContainerStyle={{ gap, paddingHorizontal: bleed, paddingVertical: spill }}>
        {children}
      </ScrollView>
      {isWeb && prev ? (
        <RailButton dir={-1} label={label} top={coverHeight / 2} onPress={() => go(-1)} />
      ) : null}
      {isWeb && next ? (
        <RailButton dir={1} label={label} top={coverHeight / 2} onPress={() => go(1)} />
      ) : null}
    </View>
  );
}

function RailButton({
  dir,
  label,
  top,
  onPress,
}: {
  dir: 1 | -1;
  label: string;
  top: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${dir > 0 ? '다음' : '이전'}`}
      onPress={onPress}
      style={[
        styles.hit,
        { top: top - hitSize / 2 },
        dir > 0 ? { right: -spacing.md } : { left: -spacing.md },
      ]}>
      {({ hovered, pressed }: WebPressState) => (
        <View
          style={[
            styles.button,
            {
              backgroundColor: hovered || pressed ? colors.surface : colors.card,
              borderColor: colors.border,
            },
          ]}>
          <SymbolView
            name={dir > 0 ? 'chevron.right' : 'chevron.left'}
            tintColor={colors.text}
            size={20}
          />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    position: 'absolute',
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(0,0,0,0.14)',
  } as ViewStyle,
});
