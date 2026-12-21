import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Cover } from '@/components/Cover';
import { usePressScale } from '@/components/motion/usePressScale';
import { POSTER_ASPECT, posterLook, type FrameSize } from '@/domain/posterWall';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { isWeb } from '@/lib/responsive';
import type { WallPalette } from '@/theme/decor';
import { hoverLift } from '@/theme/motion';
import { fonts, radius } from '@/theme/tokens';

import { useLift } from '../useLift';
import { Reveal } from '@/components/motion/Reveal';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  item: WorkListItem;
  size: FrameSize;
  wall: WallPalette;
  onPress: (item: WorkListItem) => void;
  onLongPress?: (item: WorkListItem) => void;
  /** W4 — 요약 카드를 연 액자 (살짝 떠오름) */
  selected?: boolean;
  /** 처음 묶음 등장 차례 — 없으면 등장 연출 없이 바로 (useFirstReveal) */
  enterOrder?: number;
};

/**
 * 액자에 넣은 포스터 한 장(액자 색 · 질감 · 두께는 꾸미기 21) — 위쪽 조명이 액자 위로 번지고, 아래로 그림자.
 * 두 번 이상 본 작품은 "N회차" 배지, '볼 예정'은 반투명 + "볼 예정" 스티커 (§4.5).
 * 웹: 마우스를 올리거나 포커스 · 요약을 열면 그림자는 그대로 두고 hoverLift 만큼 떠오름.
 */
export const PosterFrame = memo(function PosterFrame({
  item,
  size,
  wall,
  onPress,
  onLongPress,
  selected = false,
  enterOrder,
}: Props) {
  const { planned, badge } = posterLook(item);
  const status = statusLabel('movie', item.status);
  const small = size.width < 96;
  const lift = useLift({ lifted: selected, liftBy: hoverLift });
  const press = usePressScale();
  return (
    <Reveal index={enterOrder} animate={enterOrder !== undefined} style={{ width: size.width }}>
      {/* 조명 — 액자 위쪽으로 둥글게 번지는 빛 */}
      <View
        pointerEvents="none"
        style={[
          styles.glow,
          {
            left: -size.width * 0.3,
            right: -size.width * 0.3,
            height: size.height * 0.75,
            // 가운데가 액자 윗변 근처, 가장자리(70%)에서 완전히 사라짐 — 네모 경계가 보이지 않게
            backgroundImage: `radial-gradient(ellipse at center, ${wall.light} 0%, transparent 70%)`,
          },
        ]}
      />
      <Animated.View style={lift.style}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${status}${badge ? `, ${badge}` : ''}`}
          accessibilityHint={
            isWeb ? '요약을 열어요' : '작품 상세로 가요. 길게 누르면 상태를 바꿔요'
          }
          accessibilityState={isWeb ? { expanded: selected } : undefined}
          onPress={() => onPress(item)}
          onLongPress={onLongPress ? () => onLongPress(item) : undefined}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          {...lift.handlers}
          style={[
            styles.frame,
            {
              width: size.width,
              height: size.height,
              padding: size.border,
              backgroundColor: wall.frame,
              backgroundImage: wall.frameImage ?? undefined,
              borderColor: wall.frameEdge,
              boxShadow: `0 6px 12px ${wall.shadow}`,
            },
            press.style,
          ]}>
          <Cover
            uri={item.coverUrl}
            cacheKey={item.coverCacheKey}
            title={item.title}
            type="movie"
            width={size.posterWidth}
            aspect={POSTER_ASPECT}
            fallbackColor={item.palette?.[0]}
            dimmed={planned}
          />
          {badge ? (
            <View style={[styles.badge, { top: size.border + 4, right: size.border + 4 }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, small && styles.smallText]}>
                {badge}
              </Text>
            </View>
          ) : null}
          {planned ? (
            <View
              style={[
                styles.sticker,
                { backgroundColor: wall.sticker, left: size.border - 3, top: size.border + 6 },
              ]}>
              <Text
                allowFontScaling={false}
                style={[styles.stickerText, { color: wall.onSticker }, small && styles.smallText]}>
                {status}
              </Text>
            </View>
          ) : null}
        </AnimatedPressable>
      </Animated.View>
    </Reveal>
  );
});

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: -40 },
  frame: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 1 },
  badge: {
    position: 'absolute',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(20,20,20,0.78)',
  },
  badgeText: { fontFamily: fonts.sansBold, fontSize: 11, lineHeight: 14, color: '#FFFFFF' },
  sticker: {
    position: 'absolute',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 2,
    transform: [{ rotate: '-6deg' }],
    boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
  },
  stickerText: { fontFamily: fonts.sansBold, fontSize: 12, lineHeight: 15 },
  smallText: { fontSize: 10, lineHeight: 13 },
});
