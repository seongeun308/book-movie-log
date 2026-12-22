import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { parseDecorTab } from '@/domain/decor';
import { Alert } from '@/lib/alert';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { DECOR_TABS, DecorOptions } from './DecorParts';
import { DecorStage } from './DecorStage';
import { useDecorDraft } from './useDecorDraft';

const PAD = spacing.xl;

/** 창이 이보다 낮으면 미리보기를 고정하지 않고 선택지와 함께 스크롤 — 고정하면 선택지 · 아래 버튼 자리가 없음 */
const PINNED_PREVIEW_MIN_HEIGHT = 900;

/**
 * 21 서재 꾸미기 (웹 가운데 모달) — W4 "벽 꾸미기" · W5 "책장 꾸미기" 칩, W7 MY 메뉴에서 열림.
 * iOS 와 같은 미리보기 · 선택지(DecorParts). 아래 "적용" = 저장 후 닫기.
 */
export function DecorModal() {
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const { colors } = useTheme();
  const m = useDecorDraft(parseDecorTab(tabParam), closeModal);
  const [width, setWidth] = useState(0);
  const pinned = useWindowDimensions().height >= PINNED_PREVIEW_MIN_HEIGHT;
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const cancel = () => {
    if (!m.changed) return closeModal();
    Alert.alert('바꾼 꾸미기를 버릴까요?', undefined, [
      { text: '계속 꾸미기', style: 'cancel' },
      { text: '버리기', style: 'destructive', onPress: closeModal },
    ]);
  };

  // 낮은 창에서는 미리보기가 목록 맨 위에 있어, 자리를 맞추려면 그리로 올림
  const body = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (m.adjusting) body.current?.scrollTo({ y: 0, animated: true });
  }, [m.adjusting]);

  const preview = width > 0 ? <DecorStage draft={m} width={width} /> : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <Stack.Screen options={{ title: '서재 꾸미기' }} />
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          서재 꾸미기
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={cancel}
          style={({ hovered }: WebPressState) => [
            styles.close,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={18} />
        </Pressable>
      </View>
      <View style={[styles.top, { borderBottomColor: colors.border }]}>
        <View style={styles.tabs}>
          <Segmented options={DECOR_TABS} value={m.tab} onChange={m.setTab} />
        </View>
        {/* 안쪽 폭 재기 — 미리보기가 어느 쪽에 있든 같은 폭 */}
        <View onLayout={onLayout} style={pinned && styles.pinnedPreview}>
          {pinned ? preview : null}
        </View>
      </View>
      <ScrollView ref={body} style={styles.body} contentContainerStyle={styles.content}>
        {pinned ? null : preview}
        {width > 0 ? (
          <DecorOptions
            tab={m.tab}
            decor={m.draft}
            width={width}
            setWall={m.setWall}
            setShelf={m.setShelf}
            pickPhoto={m.pickPhoto}
            clearPhoto={m.clearPhoto}
          />
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Button label="취소" variant="secondary" onPress={cancel} />
        <Button
          label={m.uploading ? '사진 올리는 중…' : '적용'}
          onPress={m.apply}
          disabled={!m.ready || m.uploading}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexShrink: 1, minHeight: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: PAD,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: {
    paddingHorizontal: PAD,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabs: { width: 240 },
  pinnedPreview: { marginTop: spacing.md },
  body: { flexShrink: 1 },
  content: { padding: PAD, gap: spacing.xl },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: PAD,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
