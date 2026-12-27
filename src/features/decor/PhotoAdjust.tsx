import { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  DEFAULT_PHOTO_POS,
  movePhoto,
  PHOTO_ZOOM_MAX,
  PHOTO_ZOOM_STEP,
  samePhotoPos,
  zoomPhoto,
  type PhotoPos,
} from '@/domain/decor';
import { WallBackdrop } from '@/features/library/WallBackdrop';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { hitSize, numeric, radius, spacing } from '@/theme/tokens';

/** 서재 화면에서 벽이 아닌 높이 — 웹은 상단 메뉴, 앱은 상태 줄 + 탭 바 */
const CHROME = Platform.OS === 'web' ? 76 : 140;
/** 서재 머리(제목 · 탭 · 필터) 높이 — 스크롤 전에는 사진 위쪽을 이만큼 가림. 좁으면 필터가 여러 줄 */
const headHeight = (width: number) => (width < 700 ? 230 : 150);
/** 칸 최대 높이 — 좁은 창 · 앱에서는 아래 크기 버튼까지 한눈에 들어오게 낮춤 */
const maxHeight = (width: number) => (width < 520 ? 250 : 380);
/** 화살표 키 한 번에 옮기는 거리(px) */
const KEY_STEP = 16;

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

/**
 * 내 사진 벽지의 자리 맞추기 — 지금 기기의 서재 벽과 같은 비율 칸에 사진만 크게.
 * 끌어서 옮기고, − · + (앱은 두 손가락도)로 크기를 바꿈. 웹은 화살표 키도 됨.
 */
export function PhotoAdjust({
  photo,
  pos,
  width,
  onChange,
  onDone,
}: {
  photo: string;
  pos: PhotoPos;
  width: number;
  onChange: (change: (pos: PhotoPos) => PhotoPos) => void;
  onDone: () => void;
}) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);

  const wallHeight = Math.max(1, window.height - CHROME);
  const aspect = window.width / wallHeight;
  const boxWidth = Math.round(Math.min(width, maxHeight(width) * aspect));
  const box = { width: boxWidth, height: Math.round(boxWidth / aspect) };

  const move = (dx: number, dy: number) => {
    if (image) onChange((p) => movePhoto(p, dx, dy, box, image));
  };
  const zoomBy = (next: (zoom: number) => number) => {
    if (image) onChange((p) => zoomPhoto(p, next(p.zoom), box, image));
  };

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 1,
    onUpdate: (e) => move(e.changeX, e.changeY),
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    onUpdate: (e) => zoomBy((z) => z * e.scaleChange),
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  const keys =
    Platform.OS === 'web'
      ? {
          tabIndex: 0 as const,
          onKeyDown: (e: { nativeEvent: object; preventDefault: () => void }) => {
            const d = ARROWS[(e.nativeEvent as KeyboardEvent).key];
            if (!d) return;
            e.preventDefault();
            move(d[0], d[1]);
          },
        }
      : null;

  return (
    <View style={styles.root}>
      <GestureDetector gesture={gesture} touchAction="none" userSelect="none">
        <View
          {...keys}
          collapsable={false}
          accessible
          accessibilityLabel={
            Platform.OS === 'web'
              ? '벽지 사진 위치. 끌거나 화살표 키로 옮겨요'
              : '벽지 사진 위치. 끌어서 옮겨요'
          }
          style={[styles.box, box, { backgroundColor: colors.surface }]}>
          <WallBackdrop
            backdrop={{ color: colors.surface, layers: [] }}
            photo={photo}
            photoPos={pos}
            onPhotoLoad={setImage}
          />
          <View
            pointerEvents="none"
            style={[
              styles.head,
              {
                height: Math.round((headHeight(window.width) / wallHeight) * box.height),
                backgroundColor: `${colors.background}CC`,
              },
            ]}>
            <Text variant="caption">제목 · 필터 자리</Text>
          </View>
        </View>
      </GestureDetector>
      <Text variant="caption" color="textSecondary" style={styles.hint}>
        사진을 끌어 위치를 맞추세요. 크게 하면 더 넓게 움직일 수 있어요.
      </Text>
      <View style={styles.tools}>
        <ZoomButton
          label="사진 작게"
          icon="minus"
          disabled={!image || pos.zoom <= 1}
          onPress={() => zoomBy((z) => z - PHOTO_ZOOM_STEP)}
        />
        <Text variant="bodyMedium" style={[numeric, styles.percent]}>
          {Math.round(pos.zoom * 100)}%
        </Text>
        <ZoomButton
          label="사진 크게"
          icon="plus"
          disabled={!image || pos.zoom >= PHOTO_ZOOM_MAX}
          onPress={() => zoomBy((z) => z + PHOTO_ZOOM_STEP)}
        />
        <Button
          label="처음으로"
          variant="ghost"
          disabled={samePhotoPos(pos, DEFAULT_PHOTO_POS)}
          onPress={() => onChange(() => DEFAULT_PHOTO_POS)}
        />
        <Button label="미리보기" variant="secondary" onPress={onDone} />
      </View>
    </View>
  );
}

function ZoomButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'minus' | 'plus';
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.zoom, outlineButton(colors), { opacity: disabled ? 0.45 : 1 }]}>
      <SymbolView name={icon} tintColor={colors.text} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.sm },
  box: {
    borderRadius: radius.card,
    overflow: 'hidden',
    ...Platform.select({ web: { cursor: 'grab' as 'pointer' } }),
  },
  head: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { textAlign: 'center' },
  tools: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  percent: { minWidth: 52, textAlign: 'center' },
  zoom: {
    width: hitSize,
    height: hitSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
