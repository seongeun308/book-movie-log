import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { coverTarget } from '@/domain/cover';
import {
  cropPixels,
  fitScale,
  initialSpineCrop,
  moveSpineCrop,
  resizeSpineCrop,
  spinePhotoAspect,
  type CropRect,
} from '@/domain/spinePhoto';
import { showSaveError } from '@/lib/saveError';
import { useSetSpinePhoto } from '@/queries/covers';
import { useWorkList } from '@/queries/workList';
import { radius, spacing } from '@/theme/tokens';

export type SpinePhotoParams = { workId: string; uri: string; width: string; height: string };

/** 크게 · 작게 한 번에 */
const STEP = 1.12;
const DIM = 'rgba(0,0,0,0.6)';

/**
 * 11 책등 사진 — 찍은(고른) 사진에서 책등 모양 틀을 끌어 맞추고 잘라 올림.
 * 틀 비율은 책장에 그려지는 이 책의 책등 비율(domain/spinePhoto). 저장하면 책장에 바로 그 사진으로.
 * 올리기는 연결됐을 때만 — 실패하면 다시 시도 토스트.
 */
export function SpinePhotoScreen() {
  const params = useLocalSearchParams<SpinePhotoParams>();
  const imgW = Number(params.width) || 0;
  const imgH = Number(params.height) || 0;
  const insets = useSafeAreaInsets();
  const list = useWorkList();
  const item = list.data?.find((i) => i.workId === params.workId);
  const aspect = useMemo(() => spinePhotoAspect(item?.spine), [item?.spine]);
  const save = useSetSpinePhoto();

  const [box, setBox] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState<CropRect | null>(null);
  const rect = crop ?? (imgW && imgH ? initialSpineCrop(imgW, imgH, aspect) : null);
  const scale = fitScale(imgW, imgH, box.width, box.height);
  const shown = { width: imgW * scale, height: imgH * scale };
  const offset = { x: (box.width - shown.width) / 2, y: (box.height - shown.height) / 2 };

  // 끌기 — 화면 px 를 사진 px 로 바꿔 옮김
  const pan = usePanGesture({
    runOnJS: true,
    onUpdate: (e) => {
      if (!scale) return;
      setCrop((c) => {
        const base = c ?? initialSpineCrop(imgW, imgH, aspect);
        return moveSpineCrop(base, e.changeX / scale, e.changeY / scale, imgW, imgH);
      });
    },
  });

  const resize = (factor: number) =>
    setCrop((c) =>
      resizeSpineCrop(c ?? initialSpineCrop(imgW, imgH, aspect), factor, imgW, imgH, aspect),
    );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ width, height });
  };

  const submit = () => {
    if (!item || !rect || !params.uri) return;
    const input = {
      target: coverTarget('book', item.workId, item.editionId),
      uri: params.uri,
      crop: cropPixels(rect, imgW, imgH),
    };
    save.mutate(input, {
      onSuccess: () => router.back(),
      onError: (e) => showSaveError(e, { retry: submit, what: '책등 사진을 저장하지' }),
    });
  };

  const frame = rect
    ? {
        left: offset.x + rect.x * scale,
        top: offset.y + rect.y * scale,
        width: rect.width * scale,
        height: rect.height * scale,
      }
    : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="취소"
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.barButton}>
          <Text style={styles.light}>취소</Text>
        </Pressable>
        <Text variant="bodyMedium" style={styles.light} numberOfLines={1}>
          책등 맞추기
        </Text>
        <View style={styles.barButton} />
      </View>

      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={styles.stage}
          onLayout={onLayout}
          accessible
          accessibilityLabel="사진 위 책등 틀. 끌어서 책등에 맞춰 주세요">
          {params.uri && scale > 0 ? (
            <Image
              source={{ uri: params.uri }}
              contentFit="contain"
              style={{
                position: 'absolute',
                left: offset.x,
                top: offset.y,
                width: shown.width,
                height: shown.height,
              }}
            />
          ) : null}
          {frame ? (
            <>
              {/* 틀 밖은 어둡게 — 위 · 아래 · 왼쪽 · 오른쪽 */}
              <View
                pointerEvents="none"
                style={[styles.dim, { left: 0, right: 0, top: 0, height: frame.top }]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.dim,
                  { left: 0, right: 0, top: frame.top + frame.height, bottom: 0 },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.dim,
                  { left: 0, width: frame.left, top: frame.top, height: frame.height },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.dim,
                  {
                    left: frame.left + frame.width,
                    right: 0,
                    top: frame.top,
                    height: frame.height,
                  },
                ]}
              />
              <View pointerEvents="none" style={[styles.frame, frame]} />
            </>
          ) : null}
        </View>
      </GestureDetector>

      <View style={styles.bottom}>
        <Text variant="caption" style={styles.hint}>
          틀을 끌어 책등에 맞추고, 크기는 아래 버튼으로 바꿔요.{'\n'}틀 비율은 내 책장의 이 책 두께
          · 높이와 같아요.
        </Text>
        <View style={styles.controls}>
          <RoundButton icon="minus" label="틀 작게" onPress={() => resize(1 / STEP)} />
          <RoundButton icon="plus" label="틀 크게" onPress={() => resize(STEP)} />
        </View>
        {item ? (
          <Button
            label="책등으로 쓰기"
            fullWidth
            loading={save.isPending}
            disabled={!rect}
            onPress={submit}
          />
        ) : list.isPending ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.light}>책을 찾지 못했어요.</Text>
        )}
      </View>
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: 'minus' | 'plus';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { opacity: pressed ? 0.6 : 1 }]}>
      <SymbolView name={icon} tintColor="#FFFFFF" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111111' },
  bar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  barButton: { minWidth: 48 },
  light: { color: '#FFFFFF' },
  stage: { flex: 1, overflow: 'hidden' },
  dim: { position: 'absolute', backgroundColor: DIM },
  frame: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 2 },
  bottom: { padding: spacing.lg, gap: spacing.md },
  hint: { color: 'rgba(255,255,255,0.75)', textAlign: 'center' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
});
