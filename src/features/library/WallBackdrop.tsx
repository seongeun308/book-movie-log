import { Image } from 'expo-image';
import { memo, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { isLocalPhoto, useWallPhotoUri } from '@/queries/wallPhoto';
import type { Backdrop } from '@/theme/decor';

type Props = {
  backdrop: Backdrop;
  /** 내 사진 벽지 — 저장된 경로 또는 막 고른 사진 주소. 받기 전 · 실패하면 바탕색만 */
  photo?: string | null;
  /** 기본은 부모를 꽉 채움 (absoluteFill) */
  style?: StyleProp<ViewStyle>;
  /** 벽돌 크기 배율 — 작은 미리보기 칸에서 줄임 */
  scale?: number;
};

/** 레이아웃을 재기 전 벽돌 줄 수를 정할 높이 */
const FALLBACK_HEIGHT = 1200;

/**
 * 서재 벽지 (21) — 바탕색 + 그라데이션 질감 겹.
 * 스크롤 목록 뒤에 깔아 두므로 질감은 화면에 고정되고 액자 · 책장만 움직임(iOS · 웹 같음).
 * 벽돌은 줄마다 반 장 어긋난 이음매가 필요해 줄 View 로 그림(화면 높이 / 줄 높이 개).
 */
export const WallBackdrop = memo(function WallBackdrop({
  backdrop,
  photo,
  style,
  scale = 1,
}: Props) {
  const [height, setHeight] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height);
  const { color, layers, bricks } = backdrop;
  const layerStyle: ViewStyle | null = layers.length
    ? {
        backgroundImage: layers.map((l) => l.image).join(', '),
        backgroundSize: layers.map((l) => l.size ?? '100% 100%').join(', '),
        backgroundPosition: layers.map((l) => l.position ?? '0px 0px').join(', '),
      }
    : null;

  return (
    <View
      pointerEvents="none"
      onLayout={bricks ? onLayout : undefined}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: bricks ? bricks.mortar : color, overflow: 'hidden' },
        layerStyle,
        style,
      ]}>
      {photo ? <PhotoLayer photo={photo} /> : null}
      {bricks ? (
        <Bricks
          color={color}
          width={bricks.width * scale}
          height={bricks.height * scale}
          joint={Math.max(1, Math.round(bricks.joint * scale))}
          mortar={bricks.mortar}
          rows={Math.ceil((height || FALLBACK_HEIGHT) / (bricks.height * scale + bricks.joint)) + 1}
        />
      ) : null}
    </View>
  );
});

function PhotoLayer({ photo }: { photo: string }) {
  const uri = useWallPhotoUri(photo);
  if (!uri) return null;
  return (
    <Image
      // 서명 주소가 바뀌어도 같은 사진이면 다시 받지 않게 경로로 저장
      source={{ uri, cacheKey: isLocalPhoto(uri) ? undefined : photo }}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      cachePolicy="disk"
      transition={200}
    />
  );
}

function Bricks({
  color,
  width,
  height,
  joint,
  mortar,
  rows,
}: {
  color: string;
  width: number;
  height: number;
  joint: number;
  mortar: string;
  rows: number;
}) {
  // 이음매 폭(%) — 벽돌 한 장 폭 안에서
  const j = ((joint / width) * 100).toFixed(2);
  const tone = width * 3;
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <View
          key={i}
          style={{
            height,
            marginBottom: joint,
            backgroundColor: color,
            // 세로 이음매 · 벽돌마다 위 밝고 아래 어두운 면 · 세 장마다 다른 톤 (줄마다 다른 자리)
            backgroundImage: [
              `linear-gradient(to right, ${mortar} 0%, ${mortar} ${j}%, transparent ${j}%)`,
              'linear-gradient(to bottom, rgba(255,255,255,0.08) 0%, transparent 45%, rgba(0,0,0,0.12) 100%)',
              'linear-gradient(to right, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.08) 33.3%, rgba(255,255,255,0.05) 33.3%, rgba(255,255,255,0.05) 66.6%, transparent 66.6%)',
            ].join(', '),
            backgroundSize: `${width}px 100%, ${width}px 100%, ${tone}px 100%`,
            backgroundPosition: [
              `${i % 2 ? width / 2 : 0}px 0px`,
              `${i % 2 ? width / 2 : 0}px 0px`,
              `${(i * 37) % tone}px 0px`,
            ].join(', '),
          }}
        />
      ))}
    </>
  );
}
