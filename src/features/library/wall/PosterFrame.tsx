import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { POSTER_ASPECT, posterLook, type FrameSize } from '@/domain/posterWall';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { isWeb, type WebPressState } from '@/lib/responsive';
import type { WallPalette } from '@/theme/decor';
import { fonts } from '@/theme/tokens';

type Props = {
  item: WorkListItem;
  size: FrameSize;
  wall: WallPalette;
  onPress: (item: WorkListItem) => void;
  onLongPress?: (item: WorkListItem) => void;
  /** W4 — 요약 카드를 연 액자 (살짝 떠오름) */
  selected?: boolean;
};

/**
 * 액자에 넣은 포스터 한 장(액자 색 · 질감 · 두께는 꾸미기 21) — 위쪽 조명이 액자 위로 번지고, 아래로 그림자.
 * 두 번 이상 본 작품은 "N회차" 배지, '볼 예정'은 반투명 + "볼 예정" 스티커 (§4.5).
 */
export const PosterFrame = memo(function PosterFrame({
  item,
  size,
  wall,
  onPress,
  onLongPress,
  selected = false,
}: Props) {
  const { planned, badge } = posterLook(item);
  const status = statusLabel('movie', item.status);
  const small = size.width < 96;
  return (
    <View style={{ width: size.width }}>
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${status}${badge ? `, ${badge}` : ''}`}
        accessibilityHint={isWeb ? '요약을 열어요' : '작품 상세로 가요. 길게 누르면 상태를 바꿔요'}
        accessibilityState={isWeb ? { expanded: selected } : undefined}
        onPress={() => onPress(item)}
        onLongPress={onLongPress ? () => onLongPress(item) : undefined}
        style={(s: WebPressState) => {
          const lifted = selected || (isWeb && (s.hovered || s.focused));
          return [
            styles.frame,
            {
              width: size.width,
              height: size.height,
              padding: size.border,
              backgroundColor: wall.frame,
              backgroundImage: wall.frameImage ?? undefined,
              borderColor: wall.frameEdge,
              boxShadow: lifted ? `0 14px 26px ${wall.shadow}` : `0 6px 12px ${wall.shadow}`,
              transform: [{ translateY: lifted ? -4 : 0 }, { scale: s.pressed ? 0.98 : 1 }],
            },
          ];
        }}>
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
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: -40 },
  frame: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 1 },
  badge: {
    position: 'absolute',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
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
