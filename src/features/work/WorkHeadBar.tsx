import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import type { WorkInfo } from '@/queries/records';
import { enterOffset } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const THUMB = 32;
/** 머리 띠 높이 — 썸네일(2:3) + 위아래 여백 */
const THUMB_HEIGHT = Math.round(THUMB * 1.48);
export const HEAD_BAR_HEIGHT = THUMB_HEIGHT + spacing.sm * 2;

/**
 * W3 작은 머리 띠 — 히어로가 거의 다 지나가면 위에 붙음 (표지 썸네일 · 제목 · 주 버튼 하나).
 * 스크롤 위치에 묶여 움직이므로 시간 토큰 대신 거리로 나타남. 동작 줄이기면 내려오지 않고 페이드만.
 */
export function WorkHeadBar({
  work,
  cover,
  fallbackColor,
  action,
  scrollY,
  heroHeight,
}: {
  work: WorkInfo;
  cover: { uri: string | null; cacheKey?: string };
  fallbackColor?: string | null;
  action: { label: string; onPress: () => void };
  scrollY: SharedValue<number>;
  heroHeight: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  // 숨어 있을 때는 아래 히어로 버튼을 가리지 않게 누름·읽기에서 뺌
  const [shown, setShown] = useState(false);

  useAnimatedReaction(
    () => heroHeight.get() > 0 && scrollY.get() > heroHeight.get() - HEAD_BAR_HEIGHT * 1.5,
    (now, before) => {
      if (now !== before) scheduleOnRN(setShown, now);
    },
  );

  const style = useAnimatedStyle(() => {
    const h = heroHeight.get();
    // 히어로 끝에서 띠 두 개 높이만큼 남았을 때부터 띠 하나 높이 동안 나타남
    const p =
      h > 0
        ? interpolate(
            scrollY.get(),
            [h - HEAD_BAR_HEIGHT * 2, h - HEAD_BAR_HEIGHT],
            [0, 1],
            'clamp',
          )
        : 0;
    return {
      opacity: p,
      transform: [{ translateY: reduced ? 0 : (p - 1) * enterOffset }],
    };
  });

  return (
    <Animated.View
      pointerEvents={shown ? 'box-none' : 'none'}
      aria-hidden={!shown}
      style={[
        styles.bar,
        { backgroundColor: colors.card, borderBottomColor: colors.border },
        style,
      ]}>
      <PageContainer style={styles.inner}>
        {cover.uri ? (
          <Cover
            key={cover.uri}
            uri={cover.uri}
            cacheKey={cover.cacheKey}
            title={work.title}
            type={work.type}
            width={THUMB}
            fallbackColor={fallbackColor}
          />
        ) : (
          // 표지가 없으면 기본 표지의 제목 글자가 이 크기에선 잘려 보여서 대표색 면만
          <View style={[styles.thumb, { backgroundColor: fallbackColor ?? colors[work.type] }]} />
        )}
        <View style={styles.texts}>
          <Text
            variant="small"
            style={{ color: work.type === 'movie' ? colors.movie : colors.bookText }}>
            {work.type === 'movie' ? '영화' : '책'}
          </Text>
          <Text variant="heading" numberOfLines={1}>
            {work.title}
          </Text>
        </View>
        <Button label={action.label} onPress={action.onPress} style={styles.button} />
      </PageContainer>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    height: HEAD_BAR_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  thumb: { width: THUMB, height: THUMB_HEIGHT, borderRadius: radius.cover },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  button: { paddingHorizontal: spacing.lg },
});
