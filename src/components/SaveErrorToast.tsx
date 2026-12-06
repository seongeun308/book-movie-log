import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { SymbolView } from '@/components/Symbol';
import { dismissSaveError, subscribeSaveError, type SaveErrorEntry } from '@/lib/saveError';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

const AUTO_HIDE_MS = 8000;

/**
 * 27 저장 실패 — 상단 빨간 알림 + 다시 시도. 시트·모달 위에도 보이게
 * iOS 는 FullWindowOverlay(별도 창)에 그림. 루트 레이아웃에 하나만 둠.
 */
export function SaveErrorToast() {
  const [entry, setEntry] = useState<SaveErrorEntry | null>(null);
  useEffect(() => subscribeSaveError(setEntry), []);
  useEffect(() => {
    if (!entry) return;
    const t = setTimeout(() => dismissSaveError(entry.id), AUTO_HIDE_MS);
    return () => clearTimeout(t);
  }, [entry]);

  if (!entry) return null;
  return (
    <Overlay>
      <Toast entry={entry} />
    </Overlay>
  );
}

function Overlay({ children }: { children: ReactNode }) {
  if (Platform.OS === 'ios') return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {children}
    </View>
  );
}

function Toast({ entry }: { entry: SaveErrorEntry }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const retry = entry.retry;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingTop: insets.top + spacing.sm }]}>
      <Animated.View
        key={entry.id}
        entering={FadeInUp}
        exiting={FadeOutUp}
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[styles.toast, { backgroundColor: colors.danger }]}>
        <SymbolView name="exclamationmark.circle.fill" tintColor={colors.onDanger} size={20} />
        <View style={styles.texts}>
          <Text variant="bodyMedium" style={{ color: colors.onDanger }}>
            {entry.title}
          </Text>
          <Text variant="caption" style={{ color: colors.onDanger }}>
            {entry.message}
          </Text>
        </View>
        {retry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="다시 시도"
            onPress={() => {
              dismissSaveError(entry.id);
              retry();
            }}
            style={({ pressed }) => [
              styles.action,
              { borderColor: colors.onDanger, opacity: pressed ? 0.6 : 1 },
            ]}>
            <Text variant="caption" style={[styles.actionLabel, { color: colors.onDanger }]}>
              다시 시도
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="알림 닫기"
          hitSlop={8}
          onPress={() => dismissSaveError(entry.id)}
          style={styles.close}>
          <SymbolView name="xmark" tintColor={colors.onDanger} size={14} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: spacing.lg },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.card,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
    minHeight: hitSize + 12,
  },
  texts: { flex: 1, gap: spacing.xxs },
  action: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 32,
    justifyContent: 'center',
  },
  actionLabel: { fontFamily: fonts.sansBold },
  close: { width: hitSize - 8, height: hitSize, alignItems: 'center', justifyContent: 'center' },
});
